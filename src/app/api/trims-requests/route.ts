import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Setup Supabase Client
const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseUrl = rawSupabaseUrl.trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

// In-memory fallback if Supabase table is not yet migrated
let memoryRequests: any[] = [];

export async function GET() {
  if (!supabase) {
    return NextResponse.json({ requests: memoryRequests, mode: 'local' });
  }

  try {
    const { data, error } = await supabase
      .from('trims_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      // Table doesn't exist yet or connection issue
      console.warn('Could not read trims_requests from Supabase, using local fallback:', error.message);
      return NextResponse.json({
        requests: memoryRequests,
        mode: 'fallback',
        needsMigration: error.code === '42P01' || error.message.includes('does not exist'),
      });
    }

    const requests = (data || []).map((r: any) => ({
      id: r.id,
      module: r.module,
      so_li: r.so_li,
      customer: r.customer,
      style: r.style,
      requestedQty: Number(r.requested_qty) || 0,
      issuedQty: Number(r.issued_qty) || 0,
      leaderName: r.leader_name,
      trimsVariety: r.trims_variety,
      status: r.status,
      notes: r.notes || '',
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));

    return NextResponse.json({ requests, mode: 'supabase' });
  } catch (err: any) {
    console.error('Error in GET /api/trims-requests:', err);
    return NextResponse.json({ requests: memoryRequests, error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { module, so_li, customer, style, requestedQty, leaderName, trimsVariety, notes } = body;

    if (!module || !so_li || !requestedQty || !leaderName) {
      return NextResponse.json(
        { error: 'Missing required fields: Module, SO_LI, Needed Qty, and Leader Name are required.' },
        { status: 400 }
      );
    }

    const newRecord = {
      module: String(module).trim(),
      so_li: String(so_li).trim(),
      customer: String(customer || '').trim(),
      style: String(style || '').trim(),
      requested_qty: Math.max(1, Number(requestedQty) || 0),
      issued_qty: 0,
      leader_name: String(leaderName).trim(),
      trims_variety: String(trimsVariety || 'Complete Package').trim(),
      status: 'PENDING',
      notes: String(notes || '').trim(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (supabase) {
      const { data, error } = await supabase
        .from('trims_requests')
        .insert(newRecord)
        .select()
        .single();

      if (!error && data) {
        return NextResponse.json({
          success: true,
          request: {
            id: data.id,
            module: data.module,
            so_li: data.so_li,
            customer: data.customer,
            style: data.style,
            requestedQty: Number(data.requested_qty) || 0,
            issuedQty: Number(data.issued_qty) || 0,
            leaderName: data.leader_name,
            trimsVariety: data.trims_variety,
            status: data.status,
            notes: data.notes || '',
            createdAt: data.created_at,
            updatedAt: data.updated_at,
          },
        });
      }
      console.warn('Supabase insert failed, falling back to memory:', error?.message);
    }

    // Local in-memory fallback
    const fallbackItem = {
      id: Date.now(),
      ...newRecord,
      requestedQty: newRecord.requested_qty,
      issuedQty: 0,
      leaderName: newRecord.leader_name,
      trimsVariety: newRecord.trims_variety,
      createdAt: newRecord.created_at,
      updatedAt: newRecord.updated_at,
    };
    memoryRequests.unshift(fallbackItem);

    return NextResponse.json({ success: true, request: fallbackItem, mode: 'fallback' });
  } catch (err: any) {
    console.error('Error in POST /api/trims-requests:', err);
    return NextResponse.json({ error: err.message || 'Server Error' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, action, issuedQty, status, notes } = body;

    if (!id) {
      return NextResponse.json({ error: 'Request id is required' }, { status: 400 });
    }

    let updatedStatus = status;
    let newIssuedQty = issuedQty !== undefined ? Number(issuedQty) : undefined;
    let targetSoLi = '';

    // If using Supabase, read current record first
    if (supabase) {
      const { data: existing, error: fetchErr } = await supabase
        .from('trims_requests')
        .select('*')
        .eq('id', id)
        .single();

      if (existing) {
        targetSoLi = existing.so_li;
        const requested = Number(existing.requested_qty) || 0;

        if (action === 'MARK_OK') {
          updatedStatus = 'ISSUED';
          newIssuedQty = requested;
        } else if (action === 'MARK_READY_FOR_ISSUE') {
          updatedStatus = 'READY_FOR_ISSUE';
        } else if (newIssuedQty !== undefined) {
          if (newIssuedQty >= requested && requested > 0) {
            updatedStatus = 'ISSUED';
          } else if (newIssuedQty > 0) {
            updatedStatus = 'READY_FOR_ISSUE';
          }
        }

        const updates: any = {
          updated_at: new Date().toISOString(),
        };
        if (updatedStatus !== undefined) updates.status = updatedStatus;
        if (newIssuedQty !== undefined) updates.issued_qty = Math.max(0, newIssuedQty);
        if (notes !== undefined) updates.notes = notes;

        const { data: updated, error: updateErr } = await supabase
          .from('trims_requests')
          .update(updates)
          .eq('id', id)
          .select()
          .single();

        if (updateErr) throw updateErr;

        // Auto-Update Main Dashboard Trims Status to READY when Sourcing marks as ISSUED / OK
        if (updatedStatus === 'ISSUED' && targetSoLi) {
          try {
            await supabase
              .from('manual_overrides')
              .upsert(
                { so_li: targetSoLi, override_status: 'OK', updated_at: new Date().toISOString() },
                { onConflict: 'so_li' }
              );
          } catch (overrideErr) {
            console.warn('Could not auto-update manual_overrides:', overrideErr);
          }
        }

        return NextResponse.json({
          success: true,
          request: {
            id: updated.id,
            module: updated.module,
            so_li: updated.so_li,
            customer: updated.customer,
            style: updated.style,
            requestedQty: Number(updated.requested_qty) || 0,
            issuedQty: Number(updated.issued_qty) || 0,
            leaderName: updated.leader_name,
            trimsVariety: updated.trims_variety,
            status: updated.status,
            notes: updated.notes || '',
            createdAt: updated.created_at,
            updatedAt: updated.updated_at,
          },
        });
      }
    }

    // In-memory fallback if Supabase not used
    const idx = memoryRequests.findIndex((r) => r.id === id);
    if (idx !== -1) {
      const item = memoryRequests[idx];
      targetSoLi = item.so_li;
      const requested = item.requestedQty || 0;

      if (action === 'MARK_OK') {
        item.status = 'ISSUED';
        item.issuedQty = requested;
      } else if (action === 'MARK_READY_FOR_ISSUE') {
        item.status = 'READY_FOR_ISSUE';
      } else if (newIssuedQty !== undefined) {
        item.issuedQty = Math.max(0, newIssuedQty);
        if (item.issuedQty >= requested && requested > 0) {
          item.status = 'ISSUED';
        }
      }
      if (status) item.status = status;
      if (notes !== undefined) item.notes = notes;
      item.updatedAt = new Date().toISOString();

      return NextResponse.json({ success: true, request: item, mode: 'fallback' });
    }

    return NextResponse.json({ error: 'Request not found' }, { status: 404 });
  } catch (err: any) {
    console.error('Error in PATCH /api/trims-requests:', err);
    return NextResponse.json({ error: err.message || 'Server Error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'id parameter is required' }, { status: 400 });
    }

    if (supabase) {
      const { error } = await supabase.from('trims_requests').delete().eq('id', id);
      if (!error) {
        return NextResponse.json({ success: true, deletedId: id });
      }
    }

    memoryRequests = memoryRequests.filter((r) => String(r.id) !== String(id));
    return NextResponse.json({ success: true, deletedId: id, mode: 'fallback' });
  } catch (err: any) {
    console.error('Error in DELETE /api/trims-requests:', err);
    return NextResponse.json({ error: err.message || 'Server Error' }, { status: 500 });
  }
}
