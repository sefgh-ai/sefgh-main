'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { createClient } from '@/lib/supabase/client';
import { PaperPlaneRightIcon, CopyIcon, CheckCircleIcon } from '@phosphor-icons/react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function TestingTab({ userId }) {
  const [endpoint, setEndpoint] = useState('');
  const [method, setMethod] = useState('GET');
  const [headers, setHeaders] = useState('{\n  "Content-Type": "application/json"\n}');
  const [body, setBody] = useState('{\n  \n}');
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [apiKeys, setApiKeys] = useState([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const supabase = createClient();

  const fetchApiKeys = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('api_keys')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true);

      if (error) throw error;
      setApiKeys(data || []);
      if (data && data.length > 0) {
        setSelectedKey(data[0].key);
      }
    } catch (error) {
      console.error('Error fetching API keys:', error);
    }
  }, [supabase, userId]);

  useEffect(() => {
    fetchApiKeys();
  }, [fetchApiKeys]);

  const sendRequest = async () => {
    setLoading(true);
    setResponse(null);

    const startTime = performance.now();

    try {
      let parsedHeaders = {};
      try {
        parsedHeaders = JSON.parse(headers);
      } catch (e) {
        throw new Error('Invalid JSON in headers');
      }

      // Add API key to headers
      if (selectedKey) {
        parsedHeaders['Authorization'] = `Bearer ${selectedKey}`;
      }

      const options = {
        method,
        headers: parsedHeaders,
      };

      if (method !== 'GET' && method !== 'HEAD') {
        try {
          options.body = body;
        } catch (e) {
          throw new Error('Invalid JSON in body');
        }
      }

      const res = await fetch(endpoint, options);
      const endTime = performance.now();
      const responseTime = Math.round(endTime - startTime);

      let responseData;
      const contentType = res.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        responseData = await res.json();
      } else {
        responseData = await res.text();
      }

      const responseHeaders = {};
      res.headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });

      setResponse({
        status: res.status,
        statusText: res.statusText,
        headers: responseHeaders,
        data: responseData,
        time: responseTime,
        size: new Blob([JSON.stringify(responseData)]).size,
      });

      // Log the request
      await supabase.from('api_logs').insert({
        user_id: userId,
        method,
        endpoint,
        status_code: res.status,
        response_time: responseTime,
        request_body: method !== 'GET' ? body : null,
      });

    } catch (error) {
      setResponse({
        status: 0,
        statusText: 'Error',
        error: error.message,
        time: Math.round(performance.now() - startTime),
      });
    } finally {
      setLoading(false);
    }
  };

  const generateCurlCommand = () => {
    let curl = `curl -X ${method}`;
    
    try {
      const parsedHeaders = JSON.parse(headers);
      Object.entries(parsedHeaders).forEach(([key, value]) => {
        curl += ` \\\n  -H "${key}: ${value}"`;
      });
    } catch (e) {}

    if (selectedKey) {
      curl += ` \\\n  -H "Authorization: Bearer ${selectedKey}"`;
    }

    if (method !== 'GET' && body) {
      curl += ` \\\n  -d '${body}'`;
    }

    curl += ` \\\n  "${endpoint}"`;

    return curl;
  };

  const generateJavaScriptCode = () => {
    let code = `fetch('${endpoint}', {\n  method: '${method}',\n  headers: ${headers}`;
    
    if (selectedKey) {
      // R-237: invalid JSON in the Headers box used to throw here, during
      // render, and take the whole page down. The snippet keeps the raw text.
      try {
        const parsedHeaders = JSON.parse(headers);
        parsedHeaders['Authorization'] = `Bearer ${selectedKey}`;
        code = `fetch('${endpoint}', {\n  method: '${method}',\n  headers: ${JSON.stringify(parsedHeaders, null, 2)}`;
      } catch {
        // Leave `code` with the headers as typed.
      }
    }

    if (method !== 'GET' && body) {
      code += `,\n  body: ${body}`;
    }

    code += `\n})\n  .then(response => response.json())\n  .then(data => console.log(data))\n  .catch(error => console.error('Error:', error));`;

    return code;
  };

  const generatePythonCode = () => {
    let code = `import requests\n\n`;
    code += `url = "${endpoint}"\n`;
    code += `headers = ${headers.replace(/"/g, "'")}`;

    if (selectedKey) {
      code += `\nheaders["Authorization"] = "Bearer ${selectedKey}"`;
    }

    if (method !== 'GET' && body) {
      code += `\ndata = ${body}`;
    }

    code += `\n\nresponse = requests.${method.toLowerCase()}(url, headers=headers`;
    
    if (method !== 'GET' && body) {
      code += `, json=data`;
    }

    code += `)\nprint(response.json())`;

    return code;
  };

  const copyCode = (code) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // T1 (PLAYGROUND-001): the request line across the top, then the request
  // (headers, body, code) on the left and the response on the right.
  const snippets = [
    ['curl', 'cURL', generateCurlCommand],
    ['javascript', 'JavaScript', generateJavaScriptCode],
    ['python', 'Python', generatePythonCode],
  ];
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const ok = response && response.status >= 200 && response.status < 300;
  const pane = 'rounded-[10px] border border-border bg-[#010409] p-4 font-mono text-[13px] leading-relaxed overflow-auto';

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select value={method} onValueChange={setMethod}>
          <SelectTrigger className="font-mono font-semibold text-[#3fb950] sm:w-[110px]" aria-label="Method">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="GET">GET</SelectItem>
            <SelectItem value="POST">POST</SelectItem>
            <SelectItem value="PUT">PUT</SelectItem>
            <SelectItem value="PATCH">PATCH</SelectItem>
            <SelectItem value="DELETE">DELETE</SelectItem>
          </SelectContent>
        </Select>
        <Input
          placeholder="https://api.example.com/endpoint"
          aria-label="Request URL"
          value={endpoint}
          onChange={(e) => setEndpoint(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && endpoint && !loading && sendRequest()}
          className="flex-1 font-mono"
        />
        {apiKeys.length > 0 && (
          <Select value={selectedKey} onValueChange={setSelectedKey}>
            <SelectTrigger className="sm:w-[240px]" aria-label="API key">
              <SelectValue placeholder="Select an API key" />
            </SelectTrigger>
            <SelectContent>
              {apiKeys.map((key) => (
                <SelectItem key={key.id} value={key.key}>
                  {key.name} ({key.key.substring(0, 12)}...)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Button onClick={sendRequest} disabled={loading || !endpoint}>
          <PaperPlaneRightIcon className="h-4 w-4 mr-2" aria-hidden="true" />
          {loading ? 'Sending...' : 'Send'}
        </Button>
      </div>
      {apiKeys.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No active API keys yet, so requests go unsigned. Create one under API keys.
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-5 p-4">
            <Tabs defaultValue="headers">
              <TabsList>
                <TabsTrigger value="headers">Headers</TabsTrigger>
                <TabsTrigger value="body" disabled={!hasBody}>Body</TabsTrigger>
              </TabsList>
              <TabsContent value="headers" className="mt-3">
                <Textarea
                  value={headers}
                  onChange={(e) => setHeaders(e.target.value)}
                  aria-label="Headers (JSON)"
                  className="font-mono text-sm"
                  rows={8}
                />
              </TabsContent>
              <TabsContent value="body" className="mt-3">
                <Textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  aria-label="Body (JSON)"
                  className="font-mono text-sm"
                  rows={8}
                />
              </TabsContent>
            </Tabs>
            {!hasBody && <p className="-mt-2 text-xs text-muted-foreground">{method} requests have no body.</p>}

            <Tabs defaultValue="curl">
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-muted-foreground">Code</span>
                <TabsList className="ml-auto">
                  {snippets.map(([value, label]) => (
                    <TabsTrigger key={value} value={value}>{label}</TabsTrigger>
                  ))}
                </TabsList>
              </div>
              {snippets.map(([value, label, make]) => (
                <TabsContent key={value} value={value} className="mt-3">
                  <div className="relative">
                    <pre className={pane}>
                      <code>{make()}</code>
                    </pre>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute top-2 right-2"
                      aria-label={`Copy ${label} code`}
                      onClick={() => copyCode(make())}
                    >
                      {copiedCode ? <CheckCircleIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
                    </Button>
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-muted-foreground">Response</span>
              {response && (
                <span className="ml-auto flex items-center gap-3">
                  <Badge variant={ok ? 'default' : 'destructive'}>
                    {response.status} {response.statusText}
                  </Badge>
                  <span className="font-mono text-xs text-muted-foreground">{response.time} ms</span>
                  {response.size && (
                    <span className="font-mono text-xs text-muted-foreground">{(response.size / 1024).toFixed(2)} KB</span>
                  )}
                </span>
              )}
            </div>
            {!response ? (
              <div className={`${pane} mt-3 grid min-h-[320px] place-items-center text-center font-sans text-sm text-muted-foreground`}>
                {loading ? 'Waiting for the response…' : 'Send a request to see the response here.'}
              </div>
            ) : (
              <Tabs defaultValue="body" className="mt-3">
                <TabsList>
                  <TabsTrigger value="body">Body</TabsTrigger>
                  <TabsTrigger value="headers">Headers</TabsTrigger>
                </TabsList>
                <TabsContent value="body" className="mt-3">
                  {response.error ? (
                    <div className="rounded-[10px] bg-destructive/10 p-4 text-destructive" role="alert">
                      <p className="mb-2 font-semibold">Error:</p>
                      <p>{response.error}</p>
                    </div>
                  ) : (
                    <pre className={`${pane} max-h-[560px]`}>
                      <code>
                        {typeof response.data === 'string'
                          ? response.data
                          : JSON.stringify(response.data, null, 2)}
                      </code>
                    </pre>
                  )}
                </TabsContent>
                <TabsContent value="headers" className="mt-3">
                  <pre className={`${pane} max-h-[560px]`}>
                    <code>{JSON.stringify(response.headers, null, 2)}</code>
                  </pre>
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
