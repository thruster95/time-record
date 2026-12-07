import type { SupabaseClient } from '@supabase/supabase-js';
import type { StudyRecord, Subject } from '../types';
import type { SyncItem } from '../lib/sync';

const TABLE = 'items';
const PAGE = 1000; // Supabase 기본 조회 상한
const CHUNK = 500;

interface Row {
  id: string;
  kind: 'subject' | 'record';
  data: Subject | StudyRecord | null;
  updated_at: string;
  deleted: boolean;
}

function rowToItem(row: Row): SyncItem {
  return {
    id: row.id,
    kind: row.kind,
    at: Date.parse(row.updated_at),
    deleted: row.deleted,
    data: row.deleted ? null : row.data,
  };
}

export async function fetchAllItems(client: SupabaseClient): Promise<SyncItem[]> {
  const out: SyncItem[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from(TABLE)
      .select('id,kind,data,updated_at,deleted')
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as Row[];
    out.push(...rows.filter((r) => r.kind === 'subject' || r.kind === 'record').map(rowToItem));
    if (rows.length < PAGE) break;
  }
  return out;
}

export async function pushItems(client: SupabaseClient, userId: string, items: SyncItem[]): Promise<void> {
  for (let i = 0; i < items.length; i += CHUNK) {
    const rows = items.slice(i, i + CHUNK).map((it) => ({
      user_id: userId,
      id: it.id,
      kind: it.kind,
      data: it.deleted ? {} : it.data,
      updated_at: new Date(it.at).toISOString(),
      deleted: it.deleted,
    }));
    const { error } = await client.from(TABLE).upsert(rows, { onConflict: 'user_id,id' });
    if (error) throw error;
  }
}
