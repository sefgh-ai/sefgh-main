'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createClient } from '@/lib/supabase/client';
import { CopyIcon, PlusIcon, TrashIcon, EyeIcon, EyeSlashIcon, CheckCircleIcon, KeyIcon } from '@phosphor-icons/react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { useSendNotification, NotificationTemplates } from '@/hooks/useSendNotification';

export default function ApiKeysTab({ userId }) {
  const [apiKeys, setApiKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [visibleKeys, setVisibleKeys] = useState({});
  const [copiedKey, setCopiedKey] = useState(null);

  const supabase = createClient();
  const { sendFromTemplate } = useSendNotification();

  const fetchApiKeys = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('api_keys')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setApiKeys(data || []);
    } catch (error) {
      console.error('Error fetching API keys:', error);
    } finally {
      setLoading(false);
    }
  }, [supabase, userId]);

  useEffect(() => {
    fetchApiKeys();
  }, [fetchApiKeys]);

  const createApiKey = async () => {
    if (!newKeyName.trim()) return;
    if (creating) return; // Debounce: prevent duplicate requests

    setCreating(true);
    try {
      // Call server-side API to generate key
      const response = await fetch('/api/playground/keys', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: newKeyName.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to create API key');
      }

      // Use functional update to avoid array spreading issues
      setApiKeys(prev => [result.data, ...prev]);
      setNewKeyName('');
      setShowCreateForm(false);
      
      // Show the newly created key
      setVisibleKeys(prev => ({ ...prev, [result.data.id]: true }));
      
      // Send notification
      await sendFromTemplate(null, NotificationTemplates.apiKeyCreated(newKeyName.trim()));
      toast.success('API key created successfully!');
    } catch (error) {
      console.error('Error creating API key:', error);
      alert(error.message || 'Failed to create API key');
    } finally {
      setCreating(false);
    }
  };

  const deleteApiKey = async (keyId) => {
    const keyToDelete = apiKeys.find(k => k.id === keyId);
    try {
      const { error } = await supabase
        .from('api_keys')
        .delete()
        .eq('id', keyId);

      if (error) throw error;

      setApiKeys(apiKeys.filter(key => key.id !== keyId));
      
      // Send notification
      if (keyToDelete) {
        await sendFromTemplate(null, NotificationTemplates.apiKeyDeleted(keyToDelete.name));
      }
      toast.success('API key deleted');
    } catch (error) {
      console.error('Error deleting API key:', error);
      alert('Failed to delete API key');
    }
  };

  const toggleKeyVisibility = (keyId) => {
    setVisibleKeys({ ...visibleKeys, [keyId]: !visibleKeys[keyId] });
  };

  const copyToClipboard = (key, keyId) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(keyId);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const maskKey = (key) => {
    if (key.length <= 12) return '••••••••••••';
    return key.substring(0, 8) + '••••••••••••' + key.substring(key.length - 4);
  };

  if (loading) {
    return <div className="py-8 text-center text-sm text-muted-foreground">Loading API keys...</div>;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1.5">
              <CardTitle className="text-lg">Your API Keys</CardTitle>
              <CardDescription>
                Manage your API keys to authenticate requests
              </CardDescription>
            </div>
            {!showCreateForm && (
              <Button onClick={() => setShowCreateForm(true)}>
                <PlusIcon className="h-4 w-4" aria-hidden="true" />
                Create New Key
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          {showCreateForm && (
            <Card className="mb-6 bg-background">
              <CardHeader className="border-b-0 pb-4">
                <CardTitle className="text-base">Create New API Key</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="keyName">Key Name</Label>
                  <Input
                    id="keyName"
                    placeholder="e.g., Production API Key"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && createApiKey()}
                  />
                </div>
                <div className="flex gap-2">
                  <Button onClick={createApiKey} disabled={creating || !newKeyName.trim()}>
                    {creating ? 'Creating...' : 'Create Key'}
                  </Button>
                  <Button variant="outline" onClick={() => {
                    setShowCreateForm(false);
                    setNewKeyName('');
                  }}>
                    Cancel
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="space-y-3">
            {apiKeys.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <KeyIcon className="mx-auto mb-4 h-8 w-8 text-quiet" aria-hidden="true" />
                <p>No API keys yet. Create your first key to get started.</p>
              </div>
            ) : (
              apiKeys.map((key) => (
                <Card key={key.id} className="rounded-lg bg-background">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <h3 className="min-w-0 break-words font-semibold">{key.name}</h3>
                          <span className="ui-status" data-tone={key.is_active ? 'good' : undefined}>
                            {key.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <div className="mb-2 flex items-center gap-1">
                          <code className="mr-1 min-w-0 break-all rounded-md bg-muted px-3 py-1 font-mono text-sm">
                            {visibleKeys[key.id] ? key.key : maskKey(key.key)}
                          </code>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="shrink-0"
                            aria-label={visibleKeys[key.id] ? `Hide ${key.name}` : `Show ${key.name}`}
                            onClick={() => toggleKeyVisibility(key.id)}
                          >
                            {visibleKeys[key.id] ? (
                              <EyeSlashIcon className="h-4 w-4" />
                            ) : (
                              <EyeIcon className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="shrink-0"
                            aria-label={copiedKey === key.id ? `Copied ${key.name}` : `Copy ${key.name}`}
                            onClick={() => copyToClipboard(key.key, key.id)}
                          >
                            {copiedKey === key.id ? (
                              <CheckCircleIcon className="h-4 w-4 text-success" />
                            ) : (
                              <CopyIcon className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                        <p className="text-sm text-quiet">
                          Created {new Date(key.created_at).toLocaleDateString("en-IN")}
                        </p>
                      </div>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="sm" className="shrink-0 text-destructive hover:bg-destructive/10" aria-label={`Delete ${key.name}`}>
                            <TrashIcon className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete API Key?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This action cannot be undone. This will permanently delete the API key
                              and any applications using it will stop working.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive-hover" onClick={() => deleteApiKey(key.id)}>
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
