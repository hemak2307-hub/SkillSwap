import React, { Suspense, lazy, useMemo, useState } from 'react';

const SectionVisual3D = lazy(() => import('./three/SectionVisual3D.jsx'));
import { formatDateTime } from '../logic/dateUtils.js';
import {
  getCreditAudit,
  getMemberById,
  getMemberEscrowHeld,
  transactionsToCsv,
} from '../logic/skillSwapEngine.js';

const TX_LABELS = {
  BOOKING_ESCROW: 'Booking Escrow',
  MENTOR_PAYOUT: 'Mentor Payout',
  REFUND: 'Refund',
  CANCELLATION_RESERVE: 'Cancellation Reserve',
};

export default function CreditWallet({ state, activeMember }) {
  const [scope, setScope] = useState('member'); // 'member' | 'all'
  const [typeFilter, setTypeFilter] = useState('ALL');

  const memberEscrow = getMemberEscrowHeld(state, activeMember.id);
  const audit = useMemo(() => getCreditAudit(state), [state]);

  const memberLateFees = useMemo(() => {
    return state.bookings
      .filter((b) => b.learnerId === activeMember.id && b.status === 'cancelled')
      .reduce((sum, b) => sum + (b.reserveAmount || 0), 0);
  }, [state.bookings, activeMember.id]);

  const visibleTransactions = useMemo(() => {
    return state.transactions.filter((tx) => {
      if (scope === 'member' && tx.memberId !== activeMember.id) return false;
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      return true;
    });
  }, [state.transactions, scope, typeFilter, activeMember.id]);

  function handleExportCsv() {
    const csv = transactionsToCsv(state, visibleTransactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `skillswap-${scope === 'member' ? activeMember.id : 'platform'}-transactions.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <Suspense fallback={<div className="section-3d-banner" style={{ minHeight: '190px' }} />}>
        <SectionVisual3D variant="wallet" />
      </Suspense>

      <div className="page-header">
        <div>
          <h1 className="page-title">Credit Wallet</h1>
          <p className="page-subtitle">
            Track {activeMember.name}&apos;s balance, escrowed credits, cancellation reserve, and ledger history.
          </p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={handleExportCsv}>
          Export CSV ({visibleTransactions.length})
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Current Balance</div>
          <div className="stat-value">{activeMember.balance} cr</div>
          <div className="stat-note">Available to book sessions</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Held in Escrow</div>
          <div className="stat-value">{memberEscrow} cr</div>
          <div className="stat-note">Locked for {activeMember.name}&apos;s booked sessions</div>
        </div>
        <div className="stat-card" style={{ backgroundColor: 'var(--lime)', color: 'var(--plum)' }}>
          <div className="stat-label" style={{ color: 'var(--plum)' }}>Total Earned</div>
          <div className="stat-value" style={{ color: 'var(--plum)' }}>
            +{activeMember.totalEarned} cr
          </div>
          <div className="stat-note" style={{ color: 'var(--plum)' }}>
            Released after completed mentoring
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Spent (Net)</div>
          <div className="stat-value">{activeMember.totalSpent} cr</div>
          <div className="stat-note">Includes {memberLateFees} cr late cancel fee(s)</div>
        </div>
      </div>

      <section className="card" style={{ marginBottom: '20px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '12px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.08rem' }}>
              Platform Escrow &amp; Cancellation Reserve Ledger
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Every credit on SkillSwap is conserved across member wallets, active escrow, and the cancellation reserve.
            </p>
          </div>
          <span className={`badge ${audit.isBalanced ? 'badge-success' : 'badge-danger'}`}>
            {audit.isBalanced
              ? `Credit Conservation Verified: ${audit.actualTotal} / ${audit.expectedTotal} cr`
              : `Audit Mismatch: ${audit.actualTotal} / ${audit.expectedTotal} cr`}
          </span>
        </div>

        <div className="stats-grid" style={{ marginBottom: 0 }}>
          <div className="card-muted">
            <div className="stat-label">All Member Balances</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, marginTop: '4px' }}>
              {audit.memberBalances} cr
            </div>
          </div>
          <div className="card-muted">
            <div className="stat-label">Platform Escrow Held</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, marginTop: '4px' }}>
              {audit.escrowTotal} cr
            </div>
          </div>
          <div className="card-muted" style={{ backgroundColor: 'var(--coral-soft)', color: 'var(--plum)' }}>
            <div className="stat-label" style={{ color: 'var(--plum)' }}>Cancellation Reserve</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, marginTop: '4px', color: 'var(--plum)' }}>
              {audit.reserveTotal} cr
            </div>
          </div>
          <div className="card-muted">
            <div className="stat-label">Total System Credits</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, marginTop: '4px' }}>
              {audit.actualTotal} cr
            </div>
          </div>
        </div>
      </section>

      <section>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '12px',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Transaction History</h2>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <select
              className="select"
              style={{ width: 'auto' }}
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              aria-label="Transaction scope"
            >
              <option value="member">{activeMember.name}&apos;s Transactions</option>
              <option value="all">All Platform Transactions</option>
            </select>
            <select
              className="select"
              style={{ width: 'auto' }}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Filter transaction type"
            >
              <option value="ALL">All Types</option>
              <option value="BOOKING_ESCROW">Booking Escrow</option>
              <option value="MENTOR_PAYOUT">Mentor Payout</option>
              <option value="REFUND">Refund</option>
              <option value="CANCELLATION_RESERVE">Cancellation Reserve</option>
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Date &amp; Time</th>
                <th>Member</th>
                <th>Type</th>
                <th>Details</th>
                <th>Amount</th>
                <th>Balance After</th>
              </tr>
            </thead>
            <tbody>
              {visibleTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No transactions match the selected filters.
                  </td>
                </tr>
              ) : (
                visibleTransactions.map((tx) => {
                  const member = getMemberById(state, tx.memberId);
                  const isPositive = tx.amount > 0;
                  const isReserve = tx.type === 'CANCELLATION_RESERVE';
                  return (
                    <tr key={tx.id}>
                      <td>
                        <code>{tx.id}</code>
                      </td>
                      <td>{formatDateTime(tx.createdAt)}</td>
                      <td>{member?.name || tx.memberId}</td>
                      <td>
                        <span
                          className={`badge ${
                            tx.type === 'MENTOR_PAYOUT'
                              ? 'badge-success'
                              : tx.type === 'REFUND'
                              ? 'badge-accent'
                              : tx.type === 'CANCELLATION_RESERVE'
                              ? 'badge-warning'
                              : 'badge-primary'
                          }`}
                        >
                          {TX_LABELS[tx.type] || tx.type}
                        </span>
                      </td>
                      <td>
                        {tx.description}
                        {tx.bookingId && (
                          <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>
                            ({tx.bookingId})
                          </span>
                        )}
                      </td>
                      <td>
                        {isReserve ? (
                          <span className="badge badge-warning">0 cr (to Reserve)</span>
                        ) : isPositive ? (
                          <span className="badge badge-success">+{tx.amount} cr</span>
                        ) : (
                          <span className="badge badge-danger">{tx.amount} cr</span>
                        )}
                      </td>
                      <td>{tx.balanceAfter} cr</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
