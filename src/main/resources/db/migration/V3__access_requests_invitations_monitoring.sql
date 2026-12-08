-- Access requests, hashed invitations, last login tracking, and enriched audit metadata

ALTER TABLE users
    ADD COLUMN last_login_at DATETIME(6) NULL AFTER token_version;

ALTER TABLE audit_logs
    ADD COLUMN metadata TEXT NULL AFTER details,
    ADD COLUMN correlation_id VARCHAR(64) NULL AFTER metadata;

CREATE INDEX idx_audit_logs_actor_created ON audit_logs (actor_user_id, created_at);
CREATE INDEX idx_audit_logs_correlation ON audit_logs (correlation_id);
CREATE INDEX idx_audit_logs_actor_email ON audit_logs (actor_email, created_at);

CREATE TABLE access_requests (
    id BIGINT NOT NULL AUTO_INCREMENT,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL,
    organization VARCHAR(150) NULL,
    reason VARCHAR(1000) NOT NULL,
    status VARCHAR(20) NOT NULL,
    pending_email_key VARCHAR(150) NULL,
    assigned_role VARCHAR(30) NULL,
    reviewed_by BIGINT NULL,
    reviewer_notes VARCHAR(500) NULL,
    reviewed_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    CONSTRAINT pk_access_requests PRIMARY KEY (id),
    CONSTRAINT uk_access_requests_pending_email UNIQUE (pending_email_key),
    CONSTRAINT fk_access_requests_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_access_requests_status_created ON access_requests (status, created_at);
CREATE INDEX idx_access_requests_email ON access_requests (email);

CREATE TABLE user_invitations (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    access_request_id BIGINT NULL,
    email VARCHAR(150) NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    used_at DATETIME(6) NULL,
    revoked_at DATETIME(6) NULL,
    created_by BIGINT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT pk_user_invitations PRIMARY KEY (id),
    CONSTRAINT uk_user_invitations_token_hash UNIQUE (token_hash),
    CONSTRAINT fk_user_invitations_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_user_invitations_request FOREIGN KEY (access_request_id) REFERENCES access_requests (id),
    CONSTRAINT fk_user_invitations_creator FOREIGN KEY (created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_user_invitations_user_used ON user_invitations (user_id, used_at);
CREATE INDEX idx_user_invitations_email ON user_invitations (email);
