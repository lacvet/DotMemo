-- ============================================================
-- S-Notion Database Schema v1
-- SQLite 3.x, FTS5 필요
-- ============================================================

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA synchronous = NORMAL;

-- ──────────────────────────────────────────
-- 1. 프로젝트
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS projects (
    id          TEXT    PRIMARY KEY,          -- GUID
    name        TEXT    NOT NULL,
    parent_id   TEXT    REFERENCES projects(id) ON DELETE SET NULL,
    color       TEXT    NOT NULL DEFAULT '#6C63FF',  -- HEX 색상
    status      TEXT    NOT NULL DEFAULT 'active'    -- active|hold|done|archive
                        CHECK(status IN ('active','hold','done','archive')),
    is_pinned   INTEGER NOT NULL DEFAULT 0,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_projects_parent ON projects(parent_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);

-- ──────────────────────────────────────────
-- 2. 기록(Entry)
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS entries (
    id          TEXT    PRIMARY KEY,          -- GUID
    title       TEXT    NOT NULL DEFAULT '',
    content     TEXT    NOT NULL DEFAULT '',  -- Markdown
    entry_date  TEXT    NOT NULL,             -- yyyy-MM-dd
    project_id  TEXT    REFERENCES projects(id) ON DELETE SET NULL,
    is_pinned   INTEGER NOT NULL DEFAULT 0,
    is_favorite INTEGER NOT NULL DEFAULT 0,
    is_archived INTEGER NOT NULL DEFAULT 0,
    word_count  INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_entries_date       ON entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_entries_project    ON entries(project_id);
CREATE INDEX IF NOT EXISTS idx_entries_updated    ON entries(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_entries_archived   ON entries(is_archived);

-- ──────────────────────────────────────────
-- 3. 태그
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tags (
    id          TEXT    PRIMARY KEY,
    name        TEXT    NOT NULL UNIQUE,
    parent_id   TEXT    REFERENCES tags(id) ON DELETE SET NULL,
    color       TEXT    NOT NULL DEFAULT '#94A3B8',
    created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- 마이그레이션: parent_id가 없는 기존 DB 호환
-- ALTER TABLE은 IF NOT EXISTS 지원 안 하므로 PRAGMA로 확인 후 처리는 코드에서

CREATE TABLE IF NOT EXISTS entry_tags (
    entry_id    TEXT    NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
    tag_id      TEXT    NOT NULL REFERENCES tags(id)   ON DELETE CASCADE,
    PRIMARY KEY (entry_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_entry_tags_tag   ON entry_tags(tag_id);
CREATE INDEX IF NOT EXISTS idx_entry_tags_entry ON entry_tags(entry_id);

-- ──────────────────────────────────────────
-- 4. 첨부파일
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS attachments (
    id          TEXT    PRIMARY KEY,
    entry_id    TEXT    NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
    file_name   TEXT    NOT NULL,
    file_path   TEXT    NOT NULL,   -- %AppData%\SNotion\attachments\ 상대경로
    mime_type   TEXT    NOT NULL DEFAULT 'application/octet-stream',
    file_size   INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_attachments_entry ON attachments(entry_id);

-- ──────────────────────────────────────────
-- 5. 스냅샷 (버전 히스토리)
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS snapshots (
    id          TEXT    PRIMARY KEY,
    entry_id    TEXT    NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
    content     TEXT    NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_snapshots_entry ON snapshots(entry_id);

-- ──────────────────────────────────────────
-- 6. FTS5 전문 검색 인덱스
-- ──────────────────────────────────────────
CREATE VIRTUAL TABLE IF NOT EXISTS entries_fts USING fts5(
    title,
    content,
    content     = 'entries',
    content_rowid = 'rowid',
    tokenize    = 'unicode61 tokenchars ''_'''
);

-- FTS 자동 동기화 트리거
CREATE TRIGGER IF NOT EXISTS entries_fts_insert
AFTER INSERT ON entries BEGIN
    INSERT INTO entries_fts(rowid, title, content)
    VALUES (new.rowid, new.title, new.content);
END;

CREATE TRIGGER IF NOT EXISTS entries_fts_update
AFTER UPDATE ON entries BEGIN
    INSERT INTO entries_fts(entries_fts, rowid, title, content)
    VALUES ('delete', old.rowid, old.title, old.content);
    INSERT INTO entries_fts(rowid, title, content)
    VALUES (new.rowid, new.title, new.content);
END;

CREATE TRIGGER IF NOT EXISTS entries_fts_delete
AFTER DELETE ON entries BEGIN
    INSERT INTO entries_fts(entries_fts, rowid, title, content)
    VALUES ('delete', old.rowid, old.title, old.content);
END;

-- updated_at 자동 갱신 트리거
CREATE TRIGGER IF NOT EXISTS entries_updated_at
AFTER UPDATE ON entries BEGIN
    UPDATE entries SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE id = new.id;
END;

CREATE TRIGGER IF NOT EXISTS projects_updated_at
AFTER UPDATE ON projects BEGIN
    UPDATE projects SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE id = new.id;
END;

-- ──────────────────────────────────────────
-- 7. 기록 템플릿
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS templates (
    id          TEXT    PRIMARY KEY,
    name        TEXT    NOT NULL,
    content     TEXT    NOT NULL DEFAULT '',
    created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- 기본 템플릿 시드
INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-daily',   '📅 일일 업무 일지',
     '# {날짜} 업무 일지' || char(10) || char(10) ||
     '## 오늘 할 일' || char(10) ||
     '- [ ] ' || char(10) || char(10) ||
     '## 완료한 일' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 내일 예정' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 메모' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-meeting',  '📋 회의록',
     '# 회의록' || char(10) || char(10) ||
     '**일시:** {날짜}' || char(10) ||
     '**참석자:** ' || char(10) ||
     '**안건:** ' || char(10) || char(10) ||
     '## 논의 내용' || char(10) || char(10) ||
     '## 결정 사항' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## Action Item' || char(10) ||
     '| 담당 | 내용 | 기한 |' || char(10) ||
     '|---|---|---|' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-retrospect', '🔍 회고록',
     '# 회고 — {날짜}' || char(10) || char(10) ||
     '## Keep (잘한 것)' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## Problem (문제점)' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## Try (시도할 것)' || char(10) ||
     '- ' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-techdoc', '📄 기술 문서',
     '# 기술 문서' || char(10) || char(10) ||
     '**작성일:** {날짜}' || char(10) ||
     '**작성자:** ' || char(10) ||
     '**버전:** 1.0' || char(10) || char(10) ||
     '## 개요' || char(10) || char(10) ||
     '## 기술 사양' || char(10) || char(10) ||
     '## 구현 내용' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 테스트 결과' || char(10) ||
     '| 항목 | 결과 | 비고 |' || char(10) ||
     '|---|---|---|' || char(10) || char(10) ||
     '## 참고 자료' || char(10) ||
     '- ' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-bugreport', '🐛 버그 리포트',
     '# 버그 리포트' || char(10) || char(10) ||
     '**발견일:** {날짜}' || char(10) ||
     '**심각도:** [ ] Critical  [ ] Major  [ ] Minor' || char(10) ||
     '**상태:** 🔴 Open' || char(10) || char(10) ||
     '## 현상' || char(10) || char(10) ||
     '## 재현 절차' || char(10) ||
     '1. ' || char(10) ||
     '2. ' || char(10) ||
     '3. ' || char(10) || char(10) ||
     '## 기대 동작' || char(10) || char(10) ||
     '## 실제 동작' || char(10) || char(10) ||
     '## 원인 분석' || char(10) || char(10) ||
     '## 해결 방안' || char(10) ||
     '- ' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-weekly', '📊 주간 보고',
     '# 주간 보고 — {날짜}' || char(10) || char(10) ||
     '## 금주 실적' || char(10) ||
     '| 구분 | 내용 | 진행률 |' || char(10) ||
     '|---|---|---|' || char(10) ||
     '| | | |' || char(10) || char(10) ||
     '## 차주 계획' || char(10) ||
     '- [ ] ' || char(10) || char(10) ||
     '## 이슈 / 리스크' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 건의 사항' || char(10) ||
     '- ' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-1on1', '👥 1:1 면담',
     '# 1:1 면담 — {{날짜}}' || char(10) || char(10) ||
     '**상대:** ' || char(10) || char(10) ||
     '## 근황 / 컨디션' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 논의 사항' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 피드백' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 다음 면담까지 Action Item' || char(10) ||
     '- [ ] ' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-idea', '💡 아이디어 노트',
     '# 💡 아이디어' || char(10) || char(10) ||
     '**떠오른 날:** {{날짜}}' || char(10) || char(10) ||
     '## 핵심 아이디어' || char(10) || char(10) ||
     '## 배경 / 동기' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 기대 효과' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 실행 가능성' || char(10) ||
     '- 난이도: ' || char(10) ||
     '- 소요 기간: ' || char(10) ||
     '- 필요 리소스: ' || char(10) || char(10) ||
     '## 다음 단계' || char(10) ||
     '- [ ] ' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-study', '📖 학습 노트',
     '# 📖 학습 노트 — {{날짜}}' || char(10) || char(10) ||
     '**주제:** ' || char(10) ||
     '**출처:** ' || char(10) || char(10) ||
     '## 핵심 내용' || char(10) || char(10) ||
     '## 요약' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 새로 배운 점' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 궁금한 점 / 추가 조사' || char(10) ||
     '- [ ] ' || char(10) || char(10) ||
     '## 실무 적용 아이디어' || char(10) ||
     '- ' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-decision', '⚖️ 의사결정 기록',
     '# ⚖️ 의사결정 기록' || char(10) || char(10) ||
     '**일시:** {{날짜}}' || char(10) ||
     '**결정자:** ' || char(10) || char(10) ||
     '## 결정 사항' || char(10) || char(10) ||
     '## 배경 / 문제 정의' || char(10) || char(10) ||
     '## 검토한 대안' || char(10) ||
     '| 대안 | 장점 | 단점 |' || char(10) ||
     '|---|---|---|' || char(10) ||
     '| | | |' || char(10) || char(10) ||
     '## 최종 결정 및 이유' || char(10) || char(10) ||
     '## 후속 조치' || char(10) ||
     '- [ ] ' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-project-plan', '🎯 프로젝트 계획',
     '# 🎯 프로젝트 계획' || char(10) || char(10) ||
     '**프로젝트명:** ' || char(10) ||
     '**시작일:** {{날짜}}' || char(10) ||
     '**목표 완료일:** ' || char(10) ||
     '**담당자:** ' || char(10) || char(10) ||
     '## 목적 / 목표' || char(10) || char(10) ||
     '## 범위' || char(10) ||
     '- 포함: ' || char(10) ||
     '- 제외: ' || char(10) || char(10) ||
     '## 마일스톤' || char(10) ||
     '| 단계 | 내용 | 예정일 | 상태 |' || char(10) ||
     '|---|---|---|---|' || char(10) ||
     '| 1 | | | ⬜ |' || char(10) ||
     '| 2 | | | ⬜ |' || char(10) ||
     '| 3 | | | ⬜ |' || char(10) || char(10) ||
     '## 리스크' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 참고 자료' || char(10) ||
     '- ' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-changelog', '📋 변경 이력',
     '# 📋 변경 이력 — {{날짜}}' || char(10) || char(10) ||
     '**대상 시스템:** ' || char(10) ||
     '**변경 유형:** [ ] 신규  [ ] 수정  [ ] 삭제  [ ] 설정변경' || char(10) || char(10) ||
     '## 변경 내용' || char(10) || char(10) ||
     '## 변경 사유' || char(10) || char(10) ||
     '## 영향 범위' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 테스트 결과' || char(10) ||
     '- [ ] 정상 동작 확인' || char(10) ||
     '- [ ] 사이드 이펙트 없음' || char(10) || char(10) ||
     '## 롤백 방안' || char(10) ||
     '- ' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-brainstorm', '🧠 브레인스토밍',
     '# 🧠 브레인스토밍' || char(10) || char(10) ||
     '**주제:** ' || char(10) ||
     '**일시:** {{날짜}} {{시간}}' || char(10) ||
     '**참여자:** ' || char(10) || char(10) ||
     '## 아이디어 목록' || char(10) ||
     '1. ' || char(10) ||
     '2. ' || char(10) ||
     '3. ' || char(10) ||
     '4. ' || char(10) ||
     '5. ' || char(10) || char(10) ||
     '## 그룹핑 / 분류' || char(10) || char(10) ||
     '## 우선순위 투표' || char(10) ||
     '| 아이디어 | 점수 | 비고 |' || char(10) ||
     '|---|---|---|' || char(10) ||
     '| | | |' || char(10) || char(10) ||
     '## 선정 결과 / 다음 단계' || char(10) ||
     '- ' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-incident', '🚨 장애 보고서',
     '# 🚨 장애 보고서' || char(10) || char(10) ||
     '**발생일시:** {{날짜}} {{시간}}' || char(10) ||
     '**복구일시:** ' || char(10) ||
     '**심각도:** [ ] P1  [ ] P2  [ ] P3  [ ] P4' || char(10) ||
     '**영향 범위:** ' || char(10) || char(10) ||
     '## 장애 현상' || char(10) || char(10) ||
     '## 타임라인' || char(10) ||
     '| 시간 | 내용 |' || char(10) ||
     '|---|---|' || char(10) ||
     '| | 장애 감지 |' || char(10) ||
     '| | 원인 파악 |' || char(10) ||
     '| | 조치 완료 |' || char(10) || char(10) ||
     '## 근본 원인 (Root Cause)' || char(10) || char(10) ||
     '## 조치 내용' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 재발 방지 대책' || char(10) ||
     '- [ ] ' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-review', '🔎 코드 리뷰',
     '# 🔎 코드 리뷰 — {{날짜}}' || char(10) || char(10) ||
     '**리뷰 대상:** ' || char(10) ||
     '**작성자:** ' || char(10) ||
     '**리뷰어:** ' || char(10) || char(10) ||
     '## 변경 요약' || char(10) || char(10) ||
     '## 리뷰 항목' || char(10) ||
     '- [ ] 코드 스타일 / 컨벤션' || char(10) ||
     '- [ ] 로직 정확성' || char(10) ||
     '- [ ] 에러 처리' || char(10) ||
     '- [ ] 성능 / 최적화' || char(10) ||
     '- [ ] 보안' || char(10) ||
     '- [ ] 테스트 커버리지' || char(10) || char(10) ||
     '## 코멘트' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 결론' || char(10) ||
     '[ ] 승인  [ ] 수정 요청  [ ] 보류' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-handoff', '📦 인수인계',
     '# 📦 인수인계 문서' || char(10) || char(10) ||
     '**작성일:** {{날짜}}' || char(10) ||
     '**인계자:** ' || char(10) ||
     '**인수자:** ' || char(10) || char(10) ||
     '## 업무 개요' || char(10) || char(10) ||
     '## 주요 업무 목록' || char(10) ||
     '| 업무 | 주기 | 우선순위 | 비고 |' || char(10) ||
     '|---|---|---|---|' || char(10) ||
     '| | | | |' || char(10) || char(10) ||
     '## 진행 중인 작업' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 주요 연락처' || char(10) ||
     '| 이름 | 역할 | 연락처 |' || char(10) ||
     '|---|---|---|' || char(10) ||
     '| | | |' || char(10) || char(10) ||
     '## 시스템 / 도구 접근 정보' || char(10) ||
     '- ' || char(10) || char(10) ||
     '## 주의 사항' || char(10) ||
     '- ' || char(10));

INSERT OR IGNORE INTO templates(id, name, content) VALUES
    ('tpl-checklist', '✅ 체크리스트',
     '# ✅ 체크리스트 — {{날짜}}' || char(10) || char(10) ||
     '**목적:** ' || char(10) || char(10) ||
     '## 준비 사항' || char(10) ||
     '- [ ] ' || char(10) ||
     '- [ ] ' || char(10) ||
     '- [ ] ' || char(10) || char(10) ||
     '## 실행 항목' || char(10) ||
     '- [ ] ' || char(10) ||
     '- [ ] ' || char(10) ||
     '- [ ] ' || char(10) || char(10) ||
     '## 확인 사항' || char(10) ||
     '- [ ] ' || char(10) ||
     '- [ ] ' || char(10) || char(10) ||
     '## 비고' || char(10) ||
     '- ' || char(10));

-- ──────────────────────────────────────────
-- 8. 알림/리마인더
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reminders (
    id          TEXT    PRIMARY KEY,
    entry_id    TEXT    REFERENCES entries(id) ON DELETE CASCADE,
    title       TEXT    NOT NULL,
    remind_at   TEXT    NOT NULL,             -- ISO 8601 datetime
    is_done     INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_reminders_time  ON reminders(remind_at);
CREATE INDEX IF NOT EXISTS idx_reminders_entry ON reminders(entry_id);

-- ──────────────────────────────────────────
-- 9. 앱 설정
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS app_settings (
    key         TEXT    PRIMARY KEY,
    value       TEXT    NOT NULL
);

INSERT OR IGNORE INTO app_settings(key, value) VALUES
    ('theme',           'SystemAuto'),
    ('schema_version',  '1'),
    ('last_project_id', '');

-- ──────────────────────────────────────────
-- 10. 블록 참조 (((block-id)) 지원)
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS blocks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_id    TEXT    NOT NULL,
    block_id    TEXT    NOT NULL UNIQUE,
    line_start  INTEGER NOT NULL,
    content_preview TEXT,
    FOREIGN KEY(entry_id) REFERENCES entries(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_blocks_entry ON blocks(entry_id);
CREATE INDEX IF NOT EXISTS idx_blocks_id    ON blocks(block_id);

-- ──────────────────────────────────────────
-- 11. 초안 (비정상 종료 복구용)
-- ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS drafts (
    entry_id    TEXT    PRIMARY KEY,
    title       TEXT    NOT NULL DEFAULT '',
    content     TEXT    NOT NULL DEFAULT '',
    saved_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
