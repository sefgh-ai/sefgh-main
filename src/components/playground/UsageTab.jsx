'use client';

import { formatNumber } from "@/lib/utils/formatters";
import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { createClient } from '@/lib/supabase/client';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { TrendUpIcon, PulseIcon, ClockIcon, CurrencyDollarIcon } from '@phosphor-icons/react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// Endpoint slices: five calm hues, each 5:1 or more on a card. Every slice is
// also labelled with its endpoint, so the colour is never the only key.
const COLORS = ['#8fb0d3', '#82b69a', '#d3b488', '#a893cf', '#cf8fa3'];
// Status series share the app's status colours; errors are also dashed.
const TOTAL = 'var(--matte-lilac)';
const SUCCESS = 'var(--matte-sage)';
const ERRORS = 'var(--matte-danger)';

const axis = {
  stroke: 'var(--matte-line)',
  tick: { fill: 'var(--matte-quiet)', fontSize: 12 },
  tickLine: false,
};
const tooltip = {
  contentStyle: {
    background: 'var(--matte-raised)',
    border: '1px solid var(--matte-line)',
    borderRadius: 11,
    color: 'var(--matte-ink)',
    fontSize: 13,
  },
  itemStyle: { color: 'var(--matte-text)' },
  labelStyle: { color: 'var(--matte-ink)', fontWeight: 600 },
};
const legendText = (value) => <span style={{ color: 'var(--matte-text)', fontSize: 13 }}>{value}</span>;

const processUsageByDay = (logs, days) => {
  const dayMap = {};

  for (let i = 0; i < days; i++) {
    const date = new Date();
    date.setDate(date.getDate() - (days - 1 - i));
    const dateStr = date.toISOString().split('T')[0];
    dayMap[dateStr] = { date: dateStr, requests: 0, success: 0, errors: 0 };
  }

  logs.forEach(log => {
    const dateStr = log.created_at.split('T')[0];
    if (dayMap[dateStr]) {
      dayMap[dateStr].requests++;
      if (log.status_code >= 200 && log.status_code < 300) {
        dayMap[dateStr].success++;
      } else {
        dayMap[dateStr].errors++;
      }
    }
  });

  return Object.values(dayMap).map(day => ({
    date: new Date(day.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
    requests: day.requests,
    success: day.success,
    errors: day.errors,
  }));
};

const processEndpointUsage = (logs) => {
  const endpointMap = {};

  logs.forEach(log => {
    if (!endpointMap[log.endpoint]) {
      endpointMap[log.endpoint] = { name: log.endpoint, value: 0 };
    }
    endpointMap[log.endpoint].value++;
  });

  return Object.values(endpointMap).slice(0, 5);
};

const calculateStats = (logs) => {
  if (logs.length === 0) {
    return { totalRequests: 0, successRate: 0, avgResponseTime: 0, totalCost: 0 };
  }

  const successCount = logs.filter(log => log.status_code >= 200 && log.status_code < 300).length;
  const totalResponseTime = logs.reduce((sum, log) => sum + (log.response_time || 0), 0);
  const totalCost = logs.reduce((sum, log) => sum + (log.cost || 0), 0);

  return {
    totalRequests: logs.length,
    successRate: ((successCount / logs.length) * 100).toFixed(1),
    avgResponseTime: (totalResponseTime / logs.length).toFixed(0),
    totalCost: totalCost.toFixed(2),
  };
};

export default function UsageTab({ userId }) {
  const [usageData, setUsageData] = useState([]);
  const [stats, setStats] = useState({
    totalRequests: 0,
    successRate: 0,
    avgResponseTime: 0,
    totalCost: 0,
  });
  const [timeRange, setTimeRange] = useState('7d');
  const [loading, setLoading] = useState(true);
  const [endpointUsage, setEndpointUsage] = useState([]);

  const supabase = createClient();

  const fetchUsageData = useCallback(async () => {
    try {
      const daysMap = { '24h': 1, '7d': 7, '30d': 30, '90d': 90 };
      const days = daysMap[timeRange];
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      // Fetch API logs
      const { data: logs, error } = await supabase
        .from('api_logs')
        .select('*')
        .eq('user_id', userId)
        .gte('created_at', startDate.toISOString())
        .order('created_at', { ascending: true });

      if (error) throw error;

      // Process data for charts
      const dailyUsage = processUsageByDay(logs || [], days);
      const endpointStats = processEndpointUsage(logs || []);
      const calculatedStats = calculateStats(logs || []);

      setUsageData(dailyUsage);
      setEndpointUsage(endpointStats);
      setStats(calculatedStats);
    } catch (error) {
      console.error('Error fetching usage data:', error);
    } finally {
      setLoading(false);
    }
  }, [supabase, userId, timeRange]);

  useEffect(() => {
    fetchUsageData();
  }, [fetchUsageData]);

  if (loading) {
    return <div className="py-8 text-center text-sm text-muted-foreground">Loading usage data...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end items-center">

        <Select value={timeRange} onValueChange={setTimeRange}>
          <SelectTrigger className="w-[180px]" aria-label="Time range">
            <SelectValue placeholder="Select time range" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="24h">Last 24 hours</SelectItem>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
            <PulseIcon className="h-4 w-4 text-quiet" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{formatNumber(stats.totalRequests)}</div>
            <p className="text-xs text-quiet">API calls in selected period</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <TrendUpIcon className="h-4 w-4 text-quiet" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{stats.successRate}%</div>
            <p className="text-xs text-quiet">Successful responses</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Response Time</CardTitle>
            <ClockIcon className="h-4 w-4 text-quiet" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{stats.avgResponseTime}ms</div>
            <p className="text-xs text-quiet">Average latency</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b-0 pb-2">
            <CardTitle className="text-sm font-medium">Estimated Cost</CardTitle>
            <CurrencyDollarIcon className="h-4 w-4 text-quiet" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">${stats.totalCost}</div>
            <p className="text-xs text-quiet">Total API costs</p>
          </CardContent>
        </Card>
      </div>

      {/* Usage Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Request Timeline</CardTitle>
          <CardDescription>API requests over time</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          {usageData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={usageData}>
                <CartesianGrid stroke="var(--matte-line)" vertical={false} />
                <XAxis dataKey="date" {...axis} />
                <YAxis {...axis} width={40} allowDecimals={false} />
                <Tooltip {...tooltip} cursor={{ stroke: 'var(--matte-edge)' }} />
                <Legend formatter={legendText} />
                <Line type="monotone" dataKey="requests" stroke={TOTAL} strokeWidth={2} dot={{ r: 2.5, strokeWidth: 0, fill: TOTAL }} name="Total" />
                <Line type="monotone" dataKey="success" stroke={SUCCESS} strokeWidth={2} dot={{ r: 2.5, strokeWidth: 0, fill: SUCCESS }} name="Success" />
                <Line type="monotone" dataKey="errors" stroke={ERRORS} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 2.5, strokeWidth: 0, fill: ERRORS }} name="Errors" />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              No usage data available for the selected period
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Endpoint Usage */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Top Endpoints</CardTitle>
            <CardDescription>Most frequently used API endpoints</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            {endpointUsage.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={endpointUsage}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    stroke="var(--matte-surface)"
                    strokeWidth={2}
                    dataKey="value"
                  >
                    {endpointUsage.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...tooltip} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                No endpoint data available
              </div>
            )}
          </CardContent>
        </Card>

        {/* Request Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Request Distribution</CardTitle>
            <CardDescription>Success vs Error rate breakdown</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            {usageData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={usageData}>
                  <CartesianGrid stroke="var(--matte-line)" vertical={false} />
                  <XAxis dataKey="date" {...axis} />
                  <YAxis {...axis} width={40} allowDecimals={false} />
                  <Tooltip {...tooltip} cursor={{ fill: 'var(--matte-hover)' }} />
                  <Legend formatter={legendText} />
                  <Bar dataKey="success" fill={SUCCESS} radius={[3, 3, 0, 0]} name="Success" />
                  <Bar dataKey="errors" fill={ERRORS} radius={[3, 3, 0, 0]} name="Errors" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                No distribution data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
