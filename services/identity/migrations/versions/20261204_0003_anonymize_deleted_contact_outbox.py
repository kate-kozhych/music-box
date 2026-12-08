from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        UPDATE outbox AS o
        SET payload = o.payload || jsonb_build_object('email', a.email::text)
        FROM accounts AS a
        WHERE a.status = 'deleted' AND o.payload->>'user_id' = a.id::text
          AND o.type = 'identity.contact.email_set.v1'
    """)


def downgrade() -> None:
    pass
