package dev.algovision.profile.core;

import java.io.Serial;
import java.util.Map;

/** An expected profile or sharing failure. Framework-free: the web layer maps {@link Code} to HTTP. */
public final class ProfileException extends RuntimeException {

    public enum Code { INVALID_INPUT, NOT_FOUND, NOT_EARNED }

    @Serial
    private static final long serialVersionUID = 1L;

    private final Code code;
    private final transient Map<String, String> fieldErrors;

    public ProfileException(Code code, String message) {
        this(code, message, Map.of());
    }

    public ProfileException(Code code, String message, Map<String, String> fieldErrors) {
        super(message);
        this.code = code;
        this.fieldErrors = Map.copyOf(fieldErrors);
    }

    public Code code() {
        return code;
    }

    public Map<String, String> fieldErrors() {
        return fieldErrors;
    }
}
