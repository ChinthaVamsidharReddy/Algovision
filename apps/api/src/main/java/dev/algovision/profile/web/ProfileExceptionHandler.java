package dev.algovision.profile.web;

import dev.algovision.profile.core.ProfileException;
import java.util.List;
import java.util.Map;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Maps the framework-free {@link ProfileException} to the API's Problem Details shape. */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ProfileExceptionHandler {

    @ExceptionHandler(ProfileException.class)
    public ResponseEntity<ProblemDetail> handle(ProfileException ex) {
        HttpStatus status = switch (ex.code()) {
            case INVALID_INPUT -> HttpStatus.BAD_REQUEST;
            case NOT_FOUND -> HttpStatus.NOT_FOUND;
            case NOT_EARNED -> HttpStatus.UNPROCESSABLE_ENTITY;
        };
        ProblemDetail body = ProblemDetail.forStatusAndDetail(status, ex.getMessage());
        body.setTitle(status.getReasonPhrase());
        body.setProperty("code", ex.code().name());
        if (!ex.fieldErrors().isEmpty()) {
            List<Map<String, String>> errors = ex.fieldErrors().entrySet().stream()
                    .sorted(Map.Entry.comparingByKey())
                    .map(e -> Map.of("field", e.getKey(), "message", e.getValue()))
                    .toList();
            body.setProperty("errors", errors);
        }
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore()).body(body);
    }
}
