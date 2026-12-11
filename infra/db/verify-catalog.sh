#!/usr/bin/env bash
# Runs the exact SQL files used by the catalog and learning JDBC stores (apps/api/src/main/resources/sql/{catalog,learning})
# against a throwaway PostgreSQL 16 built from the Flyway migrations (versioned, then the repeatable catalog sync).
# Usage: infra/db/verify-catalog.sh [pg-bin-dir]
set -euo pipefail
BIN="${1:-/usr/lib/postgresql/16/bin}"
HERE="$(cd "$(dirname "$0")" && pwd)"
MIG="$HERE/../../apps/api/src/main/resources/db/migration"
SQLROOT="$HERE/../../apps/api/src/main/resources/sql"
WORK="$(mktemp -d)"; PORT=54332
chmod 755 "$WORK"
run_pg() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
[ "$(id -u)" = 0 ] && chown postgres "$WORK"
trap 'run_pg "$BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"' EXIT
run_pg "$BIN/initdb" -D "$WORK/data" -A trust -U postgres >/dev/null
run_pg "$BIN/pg_ctl" -D "$WORK/data" -o "-p $PORT -k $WORK -c listen_addresses=''" -w -l "$WORK/log" start >/dev/null
P=(psql -h "$WORK" -p "$PORT" -U postgres -q)
"${P[@]}" -c "CREATE DATABASE algovision" >/dev/null
for f in $(ls "$MIG"/V*.sql | sort -V); do "${P[@]}" -v ON_ERROR_STOP=1 -d algovision -f "$f" >/dev/null; done
"${P[@]}" -v ON_ERROR_STOP=1 -d algovision -f "$MIG/R__catalog_sync.sql" >/dev/null

PASS=0; FAILN=0
ok() { PASS=$((PASS+1)); echo "PASS  $1"; }
bad() { FAILN=$((FAILN+1)); echo "FAIL  $1  -> $2"; }
sql() { "${P[@]}" -d algovision -t -A -v ON_ERROR_STOP=1 -c "$1" 2>&1; }
# q <dir/file> name=value ...  (values become quoted psql literals; stdin so :name is substituted)
q() { local f="$1"; shift; local a=(); for kv in "$@"; do a+=(-v "${kv%%=*}='${kv#*=}'"); done
      "${P[@]}" -d algovision -t -A -v ON_ERROR_STOP=1 "${a[@]}" < "$SQLROOT/$f.sql" 2>&1; }
eq() { if [ "$2" = "$3" ]; then ok "$1"; else bad "$1" "expected '$3' got '$2'"; fi; }
has() { if grep -q -- "$3" <<<"$2"; then ok "$1"; else bad "$1" "expected to contain '$3' got '$2'"; fi; }

# ---- content sync -------------------------------------------------------------------------------------------
eq "sync publishes all 135 algorithms" "$(sql "SELECT count(*) FROM algorithms WHERE status='PUBLISHED'")" "135"
eq "no algorithm stays DRAFT" "$(sql "SELECT count(*) FROM algorithms WHERE status<>'PUBLISHED'")" "0"
eq "every algorithm has 4 language hashes" "$(sql "SELECT count(*) FROM (SELECT algorithm_id FROM algorithm_languages GROUP BY 1 HAVING count(*)=4) s")" "135"
eq "language hashes are real sha256 (540 rows; C and C++ share identical source for some algorithms, so 515 distinct)" "$(sql "SELECT count(DISTINCT content_hash) FROM algorithm_languages")" "515"
eq "one version row per algorithm after first sync" "$(sql "SELECT count(*)||'/'||min(version)||'/'||max(version) FROM algorithm_versions")" "135/1/1"
"${P[@]}" -v ON_ERROR_STOP=1 -d algovision -f "$MIG/R__catalog_sync.sql" >/dev/null
eq "re-running the sync is idempotent (no new versions, no duplicates)" "$(sql "SELECT (SELECT count(*) FROM algorithm_versions)||'/'||(SELECT count(*) FROM algorithms)||'/'||(SELECT count(*) FROM topics)||'/'||(SELECT count(*) FROM categories)")" "135/135/18/18"
eq "the V6 starter row was upgraded in place, not duplicated" "$(sql "SELECT count(*) FROM algorithms WHERE slug='linked-list-insert-head'")" "1"
# simulate edited content: change one source hash in a temp copy, expect exactly one new version and a new language hash
H=$(sql "SELECT content_hash FROM algorithm_languages al JOIN algorithms a ON a.id=al.algorithm_id WHERE a.slug='linear-search' AND language_code='java'")
NEW=$(printf 'f%.0s' $(seq 64))
sed "s/$H/$NEW/g" "$MIG/R__catalog_sync.sql" > "$WORK/changed.sql"
VH=$(sql "SELECT content_hash FROM algorithm_versions v JOIN algorithms a ON a.id=v.algorithm_id WHERE a.slug='linear-search'")
sed -i "s/$VH/$(printf 'e%.0s' $(seq 64))/g" "$WORK/changed.sql"
"${P[@]}" -v ON_ERROR_STOP=1 -d algovision -f "$WORK/changed.sql" >/dev/null
eq "changed content appends version 2 for that algorithm only" "$(sql "SELECT string_agg(a.slug||':'||v.version, ',' ORDER BY a.slug, v.version) FROM algorithm_versions v JOIN algorithms a ON a.id=v.algorithm_id WHERE a.slug='linear-search'")" "linear-search:1,linear-search:2"
eq "the other 134 algorithms still have exactly one version" "$(sql "SELECT count(*) FROM algorithm_versions v JOIN algorithms a ON a.id=v.algorithm_id WHERE a.slug<>'linear-search'")" "134"
eq "changed language hash was stored" "$(sql "SELECT content_hash FROM algorithm_languages al JOIN algorithms a ON a.id=al.algorithm_id WHERE a.slug='linear-search' AND language_code='java'")" "$NEW"

# ---- catalog reads ------------------------------------------------------------------------------------------
eq "list-categories returns 18 published categories in order" "$(q catalog/list-categories | cut -d'|' -f1 | paste -sd,)" "arrays,two-pointers,sliding-window,linked-lists,searching,sorting,stacks-and-queues,hashing,trees,heaps,recursion,dynamic-programming,graphs,backtracking,greedy,math,bit-manipulation,strings"
eq "category counts add up to 135" "$(q catalog/list-categories | awk -F'|' '{s+=$4} END{print s}')" "135"
eq "list-algorithms returns 135 rows" "$(q catalog/list-algorithms | wc -l | tr -d ' ')" "135"
eq "list-algorithms is grouped by category order (first is the first Arrays algorithm)" "$(q catalog/list-algorithms | head -1 | cut -d'|' -f1)" "best-time-to-buy-sell-stock"
eq "find-algorithm returns latest version hash" "$(q catalog/find-algorithm slug=linear-search | cut -d'|' -f15)" "$(sql "SELECT content_hash FROM algorithm_versions v JOIN algorithms a ON a.id=v.algorithm_id WHERE a.slug='linear-search' AND version=2")"
eq "find-algorithm: unknown slug returns nothing" "$(q catalog/find-algorithm slug=nope)" ""
sql "UPDATE algorithms SET status='DRAFT' WHERE slug='bubble-sort'" >/dev/null
eq "draft algorithms are hidden from find" "$(q catalog/find-algorithm slug=bubble-sort)" ""
eq "draft algorithms are hidden from the list" "$(q catalog/list-algorithms | grep -c bubble-sort || true)" "0"
sql "UPDATE algorithms SET status='PUBLISHED' WHERE slug='bubble-sort'" >/dev/null
eq "algorithm-languages lists java,python,cpp,c in order" "$(q catalog/algorithm-languages slug=binary-search | cut -d'|' -f1 | paste -sd,)" "java,python,cpp,c"
sql "UPDATE programming_languages SET enabled=false WHERE code='c'" >/dev/null
eq "disabled languages are hidden" "$(q catalog/algorithm-languages slug=binary-search | cut -d'|' -f1 | paste -sd,)" "java,python,cpp"
eq "enabled-languages follows the flag" "$(q catalog/enabled-languages | paste -sd,)" "java,python,cpp"
sql "UPDATE programming_languages SET enabled=true WHERE code='c'" >/dev/null

# ---- learning -----------------------------------------------------------------------------------------------
U=$(sql "INSERT INTO users (email, password_hash, full_name) VALUES ('a@example.com','x','Ada') RETURNING id" | head -1)
T1=2026-01-01T10:00:00Z; T2=2026-01-02T10:00:00Z; T3=2026-01-03T10:00:00Z
eq "record-view creates progress" "$(q learning/record-view userId="$U" slug=linear-search language=java at=$T1 | head -1 | grep -c '^[0-9]')" "1"
q learning/record-view userId="$U" slug=linear-search language= at=$T2 >/dev/null
eq "second view updates the same row" "$(sql "SELECT count(*) FROM user_progress")" "1"
eq "an empty language keeps the previous one" "$(sql "SELECT last_language_code FROM user_progress")" "java"
eq "first_viewed_at is kept, last_viewed_at advances" "$(sql "SELECT (first_viewed_at='$T1' AND last_viewed_at='$T2') FROM user_progress")" "t"
q learning/record-view userId="$U" slug=linear-search language=python at=$T1 >/dev/null
eq "an out-of-order older view never moves last_viewed_at back" "$(sql "SELECT last_viewed_at='$T2' FROM user_progress")" "t"
eq "record-view for an unknown slug inserts nothing" "$(q learning/record-view userId="$U" slug=ghost language=java at=$T1)" ""
OUT=$(q learning/record-view userId="$U" slug=linear-search language=klingon at=$T1 || true)
has "unknown language is rejected by the foreign key" "$OUT" "violates foreign key"
eq "mark-completed completes with completed_at" "$(q learning/mark-completed userId="$U" slug=linear-search language=java at=$T2 | head -1 | grep -c '^[0-9]')" "1"
q learning/mark-completed userId="$U" slug=linear-search language=java at=$T3 >/dev/null
eq "completing again keeps the first completed_at" "$(sql "SELECT status||':'||(completed_at='$T2')::text FROM user_progress WHERE status='COMPLETED' ORDER BY completed_at LIMIT 1")" "COMPLETED:true"
q learning/record-view userId="$U" slug=linear-search language=java at=$T3 >/dev/null
eq "viewing a completed algorithm does not reopen it" "$(sql "SELECT status FROM user_progress")" "COMPLETED"
q learning/mark-completed userId="$U" slug=bubble-sort language=c at=$T1 >/dev/null
eq "completing an unseen algorithm creates a completed row" "$(sql "SELECT count(*) FROM user_progress WHERE status='COMPLETED'")" "2"
eq "list-progress is newest first" "$(q learning/list-progress userId="$U" | cut -d'|' -f1 | paste -sd,)" "linear-search,bubble-sort"

eq "add-bookmark inserts" "$(q learning/add-bookmark userId="$U" slug=binary-search | head -1 | grep -c '^[0-9]')" "1"
eq "add-bookmark twice is a no-op (idempotent)" "$(q learning/add-bookmark userId="$U" slug=binary-search)" ""
eq "still one bookmark row" "$(sql "SELECT count(*) FROM bookmarks")" "1"
eq "add-bookmark for unknown slug adds nothing" "$(q learning/add-bookmark userId="$U" slug=ghost)" ""
eq "list-bookmarks returns it" "$(q learning/list-bookmarks userId="$U" | cut -d'|' -f1)" "binary-search"
eq "remove-bookmark returns the removed row" "$(q learning/remove-bookmark userId="$U" slug=binary-search | head -1 | grep -c '^[0-9]')" "1"
eq "remove-bookmark twice removes nothing" "$(q learning/remove-bookmark userId="$U" slug=binary-search)" ""
eq "algorithm-exists true / false" "$(q learning/algorithm-exists slug=linear-search)/$(q learning/algorithm-exists slug=ghost)" "1/"

q learning/log-activity userId="$U" eventType=VIEWED slug=linear-search at=$T1 >/dev/null
eq "log-activity stores an event" "$(sql "SELECT event_type FROM learning_activity")" "VIEWED"
OUT=$(q learning/log-activity userId="$U" eventType=HACKED slug=linear-search at=$T1 || true)
has "unknown event type is rejected" "$OUT" "learning_activity"

eq "no preferences yet" "$(q learning/get-preferences userId="$U")" ""
q learning/put-preferences userId="$U" language=cpp theme=dark speed=1.5 >/dev/null
q learning/put-preferences userId="$U" language=python theme=light speed=2.0 >/dev/null
eq "preferences upsert replaces, one row" "$(q learning/get-preferences userId="$U")|$(sql "SELECT count(*) FROM user_preferences")" "python|light|2.0|1"
OUT=$(q learning/put-preferences userId="$U" language=cpp theme=neon speed=1.0 || true)
has "invalid theme rejected" "$OUT" "user_preferences"
OUT=$(q learning/put-preferences userId="$U" language=cpp theme=dark speed=3.0 || true)
has "invalid speed rejected" "$OUT" "user_preferences"
eq "empty language stores NULL" "$(q learning/put-preferences userId="$U" language= theme=dark speed=1.0 >/dev/null; sql "SELECT language_code IS NULL FROM user_preferences")" "t"

# ---- story progress (batch 31) ------------------------------------------------------------------------------
eq "no story progress yet" "$(q learning/story-progress-list userId="$U")" ""
q learning/story-progress-add userId="$U" kind=WATCHED item=binary-search >/dev/null
q learning/story-progress-add userId="$U" kind=WATCHED item=binary-search >/dev/null
q learning/story-progress-add userId="$U" kind=CHAPTER_PASSED item=Searching >/dev/null
q learning/story-progress-add userId="$U" kind=JOURNEY_FINISHED item=2026-12-01 >/dev/null
eq "story progress add is idempotent and lists in kind order" "$(q learning/story-progress-list userId="$U" | paste -sd,)" "CHAPTER_PASSED|Searching,JOURNEY_FINISHED|2026-12-01,WATCHED|binary-search"
OUT=$(q learning/story-progress-add userId="$U" kind=HACKED item=x || true)
has "an unknown story progress kind is rejected" "$OUT" "story_progress"

# ---- profile and certificate shares (batch 32) --------------------------------------------------------------
eq "no profile yet" "$(q profile/find-profile userId="$U")" ""
SAVE=(userId="$U" education=BACHELORS college=KARE branch=CSE dob=2003-05-21 gradYear=2026 scoreKind=CGPA score=8.30 termsVersion=2026-12 termsAt=2026-12-02T00:00:00Z)
q profile/save-profile "${SAVE[@]}" >/dev/null
eq "profile saves and reads back" "$(q profile/find-profile userId="$U" | cut -d'|' -f1-8)" "BACHELORS|KARE|CSE|2003-05-21|2026|CGPA|8.30|2026-12"
eq "the terms time is stored as the same instant" "$(sql "SELECT terms_accepted_at = '2026-12-02T00:00:00Z' FROM user_profiles WHERE user_id='$U'")" "t"
q profile/save-profile userId="$U" education=PHD college=MIT branch=AI dob=2003-05-21 gradYear=2027 scoreKind=PERCENTAGE score=91.50 termsVersion=2026-12 termsAt=2026-12-02T00:00:00Z >/dev/null
eq "saving again replaces (one row)" "$(q profile/find-profile userId="$U" | cut -d'|' -f1,2,6,7)|$(sql "SELECT count(*) FROM user_profiles")" "PHD|MIT|PERCENTAGE|91.50|1"
OUT=$(q profile/save-profile userId="$U" education=WIZARD college=x branch=x dob=2003-05-21 gradYear=2026 scoreKind=CGPA score=8 termsVersion=v termsAt=2026-12-02T00:00:00Z || true)
has "an unknown education level is rejected" "$OUT" "user_profiles"
OUT=$(q profile/save-profile userId="$U" education=PHD college=x branch=x dob=2003-05-21 gradYear=2026 scoreKind=CGPA score=10.5 termsVersion=v termsAt=2026-12-02T00:00:00Z || true)
has "a CGPA above 10 is rejected" "$OUT" "ck_user_profiles_cgpa"
OUT=$(sql "INSERT INTO user_profiles (user_id, score_kind) VALUES ('$U','CGPA')" || true)
has "a result kind without a score is rejected" "$OUT" "ck_user_profiles_score_pair"
q profile/update-name userId="$U" name="Ada King" >/dev/null
eq "update-name changes the account name" "$(sql "SELECT full_name FROM users WHERE id='$U'")" "Ada King"

TOKEN=AbCdEfGhIjKlMnOpQrStUv
eq "journey-finished finds the synced finish fact" "$(q profile/journey-finished userId="$U")" "1"

q learning/mark-completed userId="$U" slug=linear-search language=java at=$T2 >/dev/null
q learning/mark-completed userId="$U" slug=bubble-sort language=java at=$T2 >/dev/null
eq "count-completed counts the completed algorithms among the slugs" "$(q profile/count-completed userId="$U" slugs="linear-search','bubble-sort','binary-search")" "2"
eq "count-completed ignores unknown slugs" "$(q profile/count-completed userId="$U" slugs="ghost")" "0"

eq "the share is created and its token returned" "$(q profile/upsert-share userId="$U" token=$TOKEN kind=JOURNEY ref=story-journey title="I finished" details="135 stories" completedOn=2026-12-01 showName=false | head -1)" "$TOKEN"
eq "upserting the same certificate keeps the first token" "$(q profile/upsert-share userId="$U" token=ZZZZZZZZZZZZZZZZZZZZZZ kind=JOURNEY ref=story-journey title="I finished it" details="135 stories" completedOn=2026-12-01 showName=true | head -1)|$(sql "SELECT count(*) FROM certificate_shares")" "$TOKEN|1"
eq "list-shares returns it" "$(q profile/list-shares userId="$U")" "$TOKEN|JOURNEY|story-journey|I finished it|135 stories|2026-12-01|t"
eq "the public view shows the name only when chosen" "$(q profile/find-public-share token=$TOKEN)" "JOURNEY|I finished it|135 stories|2026-12-01|Ada King"
q profile/upsert-share userId="$U" token=$TOKEN kind=JOURNEY ref=story-journey title="I finished it" details="135 stories" completedOn=2026-12-01 showName=false >/dev/null
eq "the public view hides the name by default" "$(q profile/find-public-share token=$TOKEN)" "JOURNEY|I finished it|135 stories|2026-12-01|"
eq "the public view never exposes email, birth date or college" "$(q profile/find-public-share token=$TOKEN | grep -c 'example.com\|2003-05-21\|MIT' || true)" "0"
OUT=$(q profile/upsert-share userId="$U" token=short kind=JOURNEY ref=x title=t details= completedOn=2026-12-01 showName=false || true)
has "a malformed token is rejected" "$OUT" "certificate_shares"
OUT=$(q profile/upsert-share userId="$U" token=AAAAAAAAAAAAAAAAAAAAAA kind=OTHER ref=x title=t details= completedOn=2026-12-01 showName=false || true)
has "an unknown certificate kind is rejected" "$OUT" "certificate_shares"
U2=$(sql "INSERT INTO users (email, password_hash, full_name) VALUES ('b@example.com','x','Bob') RETURNING id" | head -1)
eq "another user cannot stop someone else's share" "$(q profile/delete-share userId="$U2" token=$TOKEN)" ""
sql "UPDATE users SET status='DISABLED' WHERE id='$U'" >/dev/null
eq "a disabled account's link stops working" "$(q profile/find-public-share token=$TOKEN)" ""
sql "UPDATE users SET status='ACTIVE' WHERE id='$U'" >/dev/null
eq "the owner can stop sharing" "$(q profile/delete-share userId="$U" token=$TOKEN | head -1)" "$TOKEN"
eq "a stopped link no longer resolves" "$(q profile/find-public-share token=$TOKEN)" ""
q profile/upsert-share userId="$U" token=$TOKEN kind=PATH ref=arrays-basics title=t details= completedOn=2026-12-01 showName=false >/dev/null
q identity/delete-user id="$U" >/dev/null
eq "delete-user.sql removes profile, shares and story progress" "$(sql "SELECT (SELECT count(*) FROM user_profiles)+(SELECT count(*) FROM certificate_shares)+(SELECT count(*) FROM story_progress)")" "0"

# Account deletion must leave nothing behind: every foreign key into users has to cascade.
eq "every foreign key into users cascades or clears on delete (granted_by is SET NULL)" "$(sql "SELECT count(*) FROM pg_constraint WHERE contype='f' AND confrelid='users'::regclass AND confdeltype NOT IN ('c','n')")" "0"
q identity/delete-user id="$U2" >/dev/null
eq "delete-user.sql leaves no users behind" "$(sql "SELECT count(*) FROM users")" "0"

echo; echo "catalog verification: $PASS passed, $FAILN failed"
[ "$FAILN" = 0 ]
