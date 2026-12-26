import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Clock3,
  PackageOpen,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useWarranty } from '../context/WarrantyContext.jsx';
import { CATEGORIES, CategoryIcon, STATUS_COLORS, categoryColor } from '../utils/categories.jsx';
import { formatDate, formatRemaining, monthKey, toISO } from '../utils/dates.js';
import StatusBadge from './StatusBadge.jsx';

function StatCard({ icon: Icon, label, value, note, tone }) {
  return (
    <div className={`stat-card tone-${tone}`}>
      <div className="stat-icon"><Icon size={21} strokeWidth={1.9} /></div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-note">{note}</div>
    </div>
  );
}

function TimelineTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      <span>{payload[0].value} {payload[0].value === 1 ? 'warranty' : 'warranties'} expiring</span>
    </div>
  );
}

export default function Dashboard({ onOpenProduct, onGoToProducts, onGoToCertificates }) {
  const { items, stats, removeSamples } = useWarranty();

  const timeline = useMemo(() => {
    const now = new Date();
    const buckets = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() + index, 1);
      return {
        key: monthKey(toISO(date)),
        label: date.toLocaleString('en-US', { month: 'short', year: '2-digit' }),
        count: 0,
      };
    });

    items.forEach((item) => {
      if (item.daysRemaining < 0) return;
      const bucket = buckets.find((entry) => entry.key === monthKey(item.expiryDate));
      if (bucket) bucket.count += 1;
    });
    return buckets;
  }, [items]);

  const health = useMemo(() => [
    { name: 'Valid', key: 'valid', value: stats.valid, color: STATUS_COLORS.valid },
    { name: 'Expiring soon', key: 'soon', value: stats.soon, color: STATUS_COLORS.soon },
    { name: 'Expired', key: 'expired', value: stats.expired, color: STATUS_COLORS.expired },
  ].filter((entry) => entry.value > 0), [stats]);

  const categories = useMemo(() => CATEGORIES
    .map((category) => ({
      category,
      count: items.filter((item) => item.category === category).length,
    }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count), [items]);

  const attention = useMemo(() => items
    .filter((item) => item.status !== 'valid')
    .sort((a, b) => a.daysRemaining - b.daysRemaining)
    .slice(0, 5), [items]);

  const timelineTotal = timeline.reduce((sum, entry) => sum + entry.count, 0);

  return (
    <div className="dashboard">
      <div className="section-heading">
        <div>
          <h2>Overview</h2>
          <p>
            {new Intl.DateTimeFormat('en-US', {
              weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
            }).format(new Date())}
          </p>
        </div>
        {onGoToCertificates && (
          <button className="certificates-shortcut" type="button" onClick={onGoToCertificates}>
            <BadgeCheck size={15} />
            {stats.certificates} {stats.certificates === 1 ? 'certificate' : 'certificates'}
            <ArrowRight size={14} />
          </button>
        )}
      </div>

      <div className="stat-grid">
        <StatCard
          icon={PackageOpen}
          label="Total records"
          value={stats.total}
          note={`${stats.certificates} certificates · $${Math.round(stats.value).toLocaleString()} value`}
          tone="indigo"
        />
        <StatCard
          icon={BadgeCheck}
          label="Active warranties"
          value={stats.valid}
          note="Coverage in good standing"
          tone="green"
        />
        <StatCard
          icon={Clock3}
          label="Expiring soon"
          value={stats.soon}
          note="Within the next 60 days"
          tone="amber"
        />
        <StatCard
          icon={AlertTriangle}
          label="Expired"
          value={stats.expired}
          note="Check before your next repair"
          tone="red"
        />
      </div>

      {stats.hasSamples && (
        <div className="sample-banner">
          <Sparkles size={18} />
          <span>
            <strong>Sample products</strong> are included to show you how PramaanVault works.
            They live in your MongoDB database and can be removed anytime.
          </span>
          <button type="button" onClick={removeSamples}>
            <Trash2 size={15} /> Remove samples
          </button>
        </div>
      )}

      <div className="chart-grid">
        <section className="panel timeline-panel">
          <div className="panel-head">
            <div>
              <h3>Warranty expiry timeline</h3>
              <p>Coverage ending over the next 6 months</p>
            </div>
            <CalendarClock size={19} className="panel-head-icon" />
          </div>
          {timelineTotal === 0 ? (
            <div className="chart-empty">No warranties expiring in the next 6 months.</div>
          ) : (
            <div className="chart-body">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timeline} margin={{ top: 8, right: 6, bottom: 0, left: -24 }} barSize={34}>
                  <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="#e8ecf3" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#8792a6', fontSize: 12 }} dy={10} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#8792a6', fontSize: 12 }} />
                  <Tooltip content={<TimelineTooltip />} cursor={{ fill: '#f4f6fb' }} />
                  <Bar dataKey="count" radius={[8, 8, 4, 4]}>
                    {timeline.map((entry) => (
                      <Cell key={entry.key} fill={entry.count > 0 ? '#6366f1' : '#dfe4ee'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="panel health-panel">
          <div className="panel-head">
            <div>
              <h3>Warranty health</h3>
              <p>Where your coverage stands</p>
            </div>
          </div>
          {health.length === 0 ? (
            <div className="chart-empty">Add a product to see your warranty health.</div>
          ) : (
            <>
              <div className="donut-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={health}
                      dataKey="value"
                      nameKey="name"
                      innerRadius="66%"
                      outerRadius="90%"
                      paddingAngle={3}
                      stroke="none"
                    >
                      {health.map((entry) => <Cell key={entry.key} fill={entry.color} />)}
                    </Pie>
                    <Tooltip formatter={(value, name) => [value, name]} contentStyle={{ borderRadius: 12, border: '1px solid #e6eaf1', fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-center">
                  <strong>{stats.total}</strong>
                  <span>products</span>
                </div>
              </div>
              <div className="donut-legend">
                {health.map((entry) => (
                  <div className="legend-row" key={entry.key}>
                    <span className="legend-dot" style={{ background: entry.color }} />
                    <span>{entry.name}</span>
                    <strong>{entry.value}</strong>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      <div className="chart-grid bottom-grid">
        <section className="panel attention-panel">
          <div className="panel-head">
            <div>
              <h3>Needs attention</h3>
              <p>Expired warranties and those ending within 60 days</p>
            </div>
            <button className="text-link" type="button" onClick={onGoToProducts}>
              View all <ArrowRight size={15} />
            </button>
          </div>
          {attention.length === 0 ? (
            <div className="empty-inline">
              <BadgeCheck size={26} />
              <strong>Everything is covered</strong>
              <span>No warranty needs your attention right now.</span>
            </div>
          ) : (
            <div className="attention-list">
              {attention.map((item) => (
                <button
                  type="button"
                  className="attention-row"
                  key={item.id}
                  onClick={() => onOpenProduct(item)}
                >
                  <span className="attention-icon" style={{ color: categoryColor(item.category), background: `${categoryColor(item.category)}18` }}>
                    <CategoryIcon category={item.category} size={18} />
                  </span>
                  <span className="attention-name">
                    <strong>{item.name}</strong>
                    <small>{item.brand ? `${item.brand} · ` : ''}Expires {formatDate(item.expiryDate)}</small>
                  </span>
                  <StatusBadge status={item.status} label={item.label} compact />
                  <span className={`attention-days ${item.status}`}>{formatRemaining(item.daysRemaining)}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="panel categories-panel">
          <div className="panel-head">
            <div>
              <h3>By category</h3>
              <p>How your vault is organised</p>
            </div>
          </div>
          {categories.length === 0 ? (
            <div className="chart-empty">No categories yet.</div>
          ) : (
            <div className="category-list">
              {categories.slice(0, 6).map((entry) => (
                <div className="category-row" key={entry.category}>
                  <div className="category-row-top">
                    <span className="category-row-name">
                      <CategoryIcon category={entry.category} size={16} style={{ color: categoryColor(entry.category) }} />
                      {entry.category}
                    </span>
                    <strong>{entry.count}</strong>
                  </div>
                  <div className="mini-track">
                    <span style={{ width: `${(entry.count / stats.total) * 100}%`, background: categoryColor(entry.category) }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

