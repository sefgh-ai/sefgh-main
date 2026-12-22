'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { createClient } from '@/lib/supabase/client';
import { PulseIcon, WarningCircleIcon, CheckCircleIcon, ClockIcon } from '@phosphor-icons/react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function MonitoringTab({ userId }) {
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [healthMetrics, setHealthMetrics] = useState({
    // R-238: no made-up figure before there are requests to measure.
    uptime: null,
    avgLatency: 0,
    errorRate: 0,
    requestsPerSecond: 0,
  });

  const supabase = createClient();

  const fetchRecentLogs = useCallback(async () => {
    try {
      let query = supabase
        .from('api_logs')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (filterStatus !== 'all') {
        if (filterStatus === 'success') {
          query = query.gte('status_code', 200).lt('status_code', 300);
        } else if (filterStatus === 'error') {
          query = query.or('status_code.gte.400,status_code.lt.200');
        }
      }

      const { data, error } = await query;

      if (error) throw error;
      setRecentLogs(data || []);
    } catch (error) {
      console.error('Error fetching recent logs:', error);
    } finally {
      setLoading(false);
    }
  }, [supabase, userId, filterStatus]);

  const calculateHealthMetrics = useCallback(async () => {
    try {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

      const { data: recentData, error } = await supabase
        .from('api_logs')
        .select('*')
        .eq('user_id', userId)
        .gte('created_at', fiveMinutesAgo.toISOString());

      if (error) throw error;

      if (recentData && recentData.length > 0) {
        const totalRequests = recentData.length;
        const errorCount = recentData.filter(log => log.status_code >= 400 || log.status_code < 200).length;
        const totalLatency = recentData.reduce((sum, log) => sum + (log.response_time || 0), 0);
        const requestsPerSecond = totalRequests / 300; // 5 minutes = 300 seconds

        setHealthMetrics({
          uptime: ((totalRequests - errorCount) / totalRequests * 100).toFixed(2),
          avgLatency: (totalLatency / totalRequests).toFixed(0),
          errorRate: ((errorCount / totalRequests) * 100).toFixed(2),
          requestsPerSecond: requestsPerSecond.toFixed(2),
        });
      }
    } catch (error) {
      console.error('Error calculating health metrics:', error);
    }
  }, [supabase, userId]);

  useEffect(() => {
    fetchRecentLogs();
    calculateHealthMetrics();

    if (autoRefresh) {
      const interval = setInterval(() => {
        fetchRecentLogs();
        calculateHealthMetrics();
      }, 5000); // Refresh every 5 seconds

      return () => clearInterval(interval);
    }
  }, [fetchRecentLogs, calculateHealthMetrics, autoRefresh]);

  const getStatusBadge = (statusCode) => {
    if (statusCode >= 200 && statusCode < 300) {
      return <span className="ui-status" data-tone="good">Success</span>;
    } else if (statusCode >= 400 && statusCode < 500) {
      return <span className="ui-status" data-tone="warn">Client Error</span>;
    } else if (statusCode >= 500) {
      return <span className="ui-status" data-tone="bad">Server Error</span>;
    }
    return <span className="ui-status">Unknown</span>;
  };

  // The method is always written out; the tint only helps scanning.
  const getMethodColor = (method) => {
    const colors = {
      GET: 'text-info',
      POST: 'text-success',
      PUT: 'text-warning',
      DELETE: 'text-destructive',
      PATCH: 'text-matte-lilac',
    };
    return colors[method] || 'text-muted-foreground';
  };

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-IN', {
      hour: '2-digit', 
      minute: '2-digit', 
      second: '2-digit' 
    });
  };

  if (loading) {
    return <div className="py-8 text-center text-sm text-muted-foreground">Loading monitoring data...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-end items-center gap-3">

        <div className="flex items-center gap-4">
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-[180px]" aria-label="Filter by status">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Requests</SelectItem>
              <SelectItem value="success">Success Only</SelectItem>
              <SelectItem value="error">Errors Only</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex h-10 items-center gap-2 rounded-[11px] border border-border bg-background px-3">
            <div className={`h-2 w-2 rounded-full ${autoRefresh ? 'bg-success motion-safe:animate-pulse' : 'bg-input'}`} />
            <span className="text-sm text-muted-foreground">
              {autoRefresh ? 'Auto-refreshing' : 'Paused'}
            </span>
          </div>
        </div>
      </div>

      {/* Health Metrics */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b-0 pb-2">
            <CardTitle className="text-sm font-medium">Uptime</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-quiet" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{healthMetrics.uptime === null ? "—" : `${healthMetrics.uptime}%`}</div>
            <p className="text-xs text-quiet">Last 5 minutes</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Latency</CardTitle>
            <ClockIcon className="h-4 w-4 text-quiet" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{healthMetrics.avgLatency}ms</div>
            <p className="text-xs text-quiet">Response time</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b-0 pb-2">
            <CardTitle className="text-sm font-medium">Error Rate</CardTitle>
            <WarningCircleIcon className={`h-4 w-4 ${parseFloat(healthMetrics.errorRate) > 5 ? 'text-destructive' : 'text-quiet'}`} aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{healthMetrics.errorRate}%</div>
            <p className="text-xs text-quiet">Failed requests</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b-0 pb-2">
            <CardTitle className="text-sm font-medium">Throughput</CardTitle>
            <PulseIcon className="h-4 w-4 text-quiet" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{healthMetrics.requestsPerSecond}</div>
            <p className="text-xs text-quiet">Requests/second</p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity Log */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Activity</CardTitle>
          <CardDescription>Live API request log (last 50 requests)</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="space-y-2">
            {recentLogs.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <PulseIcon className="mx-auto mb-4 h-8 w-8 text-quiet" aria-hidden="true" />
                <p>No recent activity</p>
              </div>
            ) : (
              <div className="max-h-[500px] divide-y divide-border overflow-y-auto rounded-lg border">
                {recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3 transition-colors hover:bg-secondary"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-4">
                      <span className="w-20 shrink-0 font-mono text-xs text-quiet">
                        {formatTimestamp(log.created_at)}
                      </span>
                      <Badge variant="outline" className={`${getMethodColor(log.method)} w-16 shrink-0 justify-center font-semibold`}>
                        {log.method}
                      </Badge>
                      <span className="min-w-0 truncate font-mono text-sm">
                        {log.endpoint}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm tabular-nums text-muted-foreground">
                        {log.response_time}ms
                      </span>
                      {getStatusBadge(log.status_code)}
                      <span className="w-12 text-right text-sm font-semibold tabular-nums">
                        {log.status_code}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Status Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Status Summary</CardTitle>
          <CardDescription>Overview of request statuses</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex items-center gap-3 rounded-lg bg-secondary p-4">
              <CheckCircleIcon className="h-6 w-6 text-success" aria-hidden="true" />
              <div>
                <p className="text-2xl font-semibold tabular-nums">
                  {recentLogs.filter(log => log.status_code >= 200 && log.status_code < 300).length}
                </p>
                <p className="text-sm text-muted-foreground">Successful</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-secondary p-4">
              <WarningCircleIcon className="h-6 w-6 text-warning" aria-hidden="true" />
              <div>
                <p className="text-2xl font-semibold tabular-nums">
                  {recentLogs.filter(log => log.status_code >= 400 && log.status_code < 500).length}
                </p>
                <p className="text-sm text-muted-foreground">Client Errors</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-secondary p-4">
              <WarningCircleIcon className="h-6 w-6 text-destructive" aria-hidden="true" />
              <div>
                <p className="text-2xl font-semibold tabular-nums">
                  {recentLogs.filter(log => log.status_code >= 500).length}
                </p>
                <p className="text-sm text-muted-foreground">Server Errors</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
