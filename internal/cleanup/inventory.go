// Package cleanup holds the owner-credential inventory used before any retention decision is made.
//
// This is deliberately a report in one direction only: it counts rows and prints their instants. It
// has no delete path, no confirmation flag and no policy. Which classes may ever be removed, after
// what grace, with which dependent rows preserved and with what audit record are author decisions
// that have not been made. Until then, the honest tool is a measurement, not a purge.
package cleanup

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// InventoryClass is one row class in the inventory.
type InventoryClass struct {
	Name   string
	Count  int64
	Oldest *time.Time
	Newest *time.Time
}

// class is one read-only query. Every query returns count, oldest and newest in that order so the
// caller can render a uniform report; a class with no meaningful instant returns NULLs.
type class struct {
	name  string
	query string
}

var classes = []class{
	{
		name: "poems soft-deleted",
		query: `SELECT count(*), min(deleted_at), max(deleted_at)
		FROM poems WHERE deleted_at IS NOT NULL`,
	},
	{
		name: "poem versions",
		query: `SELECT count(*), NULL::timestamptz, NULL::timestamptz
		FROM poem_versions`,
	},
	{
		name: "private links active",
		query: `SELECT count(*), min(expires_at), max(expires_at)
		FROM private_links WHERE revoked_at IS NULL AND expires_at > now()`,
	},
	{
		name: "private links revoked",
		query: `SELECT count(*), min(revoked_at), max(revoked_at)
		FROM private_links WHERE revoked_at IS NOT NULL`,
	},
	{
		name: "private links expired",
		query: `SELECT count(*), min(expires_at), max(expires_at)
		FROM private_links WHERE revoked_at IS NULL AND expires_at <= now()`,
	},
	{
		name: "work proposals applied",
		query: `SELECT count(*), min(applied_at), max(applied_at)
		FROM work_proposals WHERE applied_at IS NOT NULL`,
	},
	{
		name: "work proposals pending",
		query: `SELECT count(*), min(created_at), max(created_at)
		FROM work_proposals WHERE applied_at IS NULL`,
	},
	{
		name: "guest drafts",
		query: `SELECT count(*), min(updated_at), max(updated_at)
		FROM guest_drafts`,
	},
	{
		name: "public links",
		query: `SELECT count(*), min(created_at), max(created_at)
		FROM public_links`,
	},
	{
		name: "public links revoked",
		query: `SELECT count(*), min(revoked_at), max(revoked_at)
		FROM public_links WHERE revoked_at IS NOT NULL`,
	},
	{
		name: "public submissions",
		query: `SELECT count(*), min(created_at), max(created_at)
		FROM public_submissions`,
	},
	{
		name: "guest request counters",
		query: `SELECT count(*), min(window_start), max(window_start)
		FROM guest_requests`,
	},
	{
		name: "login attempt counters",
		query: `SELECT count(*), min(first_failure), max(first_failure)
		FROM login_attempts`,
	},
}

// Inventory counts every retained row class without applying a retention policy.
func Inventory(ctx context.Context, pool *pgxpool.Pool) ([]InventoryClass, error) {
	if pool == nil {
		return nil, errors.New("cleanup inventory needs a database pool")
	}
	out := make([]InventoryClass, 0, len(classes))
	for _, item := range classes {
		var row InventoryClass
		row.Name = item.name
		if err := pool.QueryRow(ctx, item.query).Scan(&row.Count, &row.Oldest, &row.Newest); err != nil {
			return nil, fmt.Errorf("inventory %s: %w", item.name, err)
		}
		out = append(out, row)
	}
	return out, nil
}
