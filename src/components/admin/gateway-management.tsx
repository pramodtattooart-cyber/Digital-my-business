'use client';

import React, { useState, useEffect } from 'react';
import { useAdminAccess, useFirebase } from '@/firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  CreditCard,
  Save,
  Loader2,
  CheckCircle2,
  XCircle,
  QrCode,
  Banknote,
  Zap,
  Eye,
  EyeOff,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { summarizePaymentGateways } from '@/lib/admin-live-utils';

const DEFAULT_GATEWAY_CONFIG = {
  razorpay: {
    enabled: false,
    keyId: '',
    keySecret: '',
    mode: 'test',
    merchantId: '',
  },
  cashfree: {
    enabled: false,
    appId: '',
    secretKey: '',
    mode: 'sandbox',
  },
  paytm: {
    enabled: false,
    merchantId: '',
    merchantKey: '',
    website: 'WEBSTAGING',
    industryType: 'Retail',
  },
  upi: {
    enabled: false,
    upiId: '',
    merchantName: '',
    note: 'Subscription & Store Payment',
  },
};

/**
 * Payment Gateways Configuration Hub
 * Persists Razorpay, Cashfree, Paytm, and Direct UPI / QR settings to Firestore `system_config/gateways`.
 */
export function GatewayManagement({ initialConfig }: { initialConfig?: any } = {}) {
  const { firestore, user, isUserLoading } = useFirebase();
  const { canReadAdminFirestore } = useAdminAccess();
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [showSecrets, setShowSecrets] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [config, setConfig] = useState<any>(() => ({
    razorpay: { ...DEFAULT_GATEWAY_CONFIG.razorpay, ...(initialConfig?.razorpay || {}) },
    cashfree: { ...DEFAULT_GATEWAY_CONFIG.cashfree, ...(initialConfig?.cashfree || {}) },
    paytm: { ...DEFAULT_GATEWAY_CONFIG.paytm, ...(initialConfig?.paytm || {}) },
    upi: { ...DEFAULT_GATEWAY_CONFIG.upi, ...(initialConfig?.upi || {}) },
  }));

  useEffect(() => {
    if (!initialConfig) return;
    setConfig({
      razorpay: { ...DEFAULT_GATEWAY_CONFIG.razorpay, ...(initialConfig.razorpay || {}) },
      cashfree: { ...DEFAULT_GATEWAY_CONFIG.cashfree, ...(initialConfig.cashfree || {}) },
      paytm: { ...DEFAULT_GATEWAY_CONFIG.paytm, ...(initialConfig.paytm || {}) },
      upi: { ...DEFAULT_GATEWAY_CONFIG.upi, ...(initialConfig.upi || {}) },
    });
  }, [initialConfig]);

  useEffect(() => {
    if (!firestore || isUserLoading || !user || !canReadAdminFirestore) return;
    let active = true;
    const unsub = onSnapshot(
      doc(firestore, 'system_config', 'gateways'),
      (snap) => {
        if (!active) return;
        if (snap.exists()) {
          const data = snap.data();
          setConfig({
            razorpay: { ...DEFAULT_GATEWAY_CONFIG.razorpay, ...(data.razorpay || {}) },
            cashfree: { ...DEFAULT_GATEWAY_CONFIG.cashfree, ...(data.cashfree || {}) },
            paytm: { ...DEFAULT_GATEWAY_CONFIG.paytm, ...(data.paytm || {}) },
            upi: { ...DEFAULT_GATEWAY_CONFIG.upi, ...(data.upi || {}) },
          });
          if (data.updatedAt?.toDate) {
            setLastSyncedAt(data.updatedAt.toDate().toLocaleTimeString('en-IN'));
          }
        }
      },
      (error) => {
        if (!active || error?.code === 'permission-denied') return;
        console.warn('Gateways config listener warning:', error?.code || error?.message);
      }
    );
    return () => {
      active = false;
      try {
        unsub();
      } catch {
        // Ignore teardown errors if Firestore stream already terminated
      }
    };
  }, [firestore, isUserLoading, user?.uid, canReadAdminFirestore]);

  const summary = summarizePaymentGateways(config);

  const handleSave = async () => {
    if (!firestore) return;
    if (!canReadAdminFirestore) {
      toast({
        variant: 'destructive',
        title: 'Google Admin Required',
        description: 'Click "Connect Google Admin" at the top to load and save Payment Gateways.',
      });
      return;
    }
    setIsSaving(true);
    try {
      await setDoc(
        doc(firestore, 'system_config', 'gateways'),
        {
          razorpay: config.razorpay,
          cashfree: config.cashfree,
          paytm: config.paytm,
          upi: config.upi,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setLastSyncedAt(new Date().toLocaleTimeString('en-IN'));
      toast({
        title: 'Payment Gateways Saved Live',
        description: `${summary.enabledCount} gateway${summary.enabledCount === 1 ? '' : 's'} enabled in Firestore.`,
      });
    } catch (e) {
      console.error('Save gateways config error:', e);
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: 'Verified Google Admin authentication is required to update payment gateways.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-20 text-left">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
            Payment Gateways
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Configure Razorpay, Cashfree, Paytm, and Direct UPI / QR. Live status updates immediately across Sidebar, Command Center, and Master Reports.
            {lastSyncedAt && (
              <span className="text-blue-400 ml-2 font-mono tabular-nums">
                Saved {lastSyncedAt}
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowSecrets((v) => !v)}
            className="h-9 px-3 rounded-lg border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 text-xs"
          >
            {showSecrets ? <EyeOff className="w-3.5 h-3.5 mr-1.5" /> : <Eye className="w-3.5 h-3.5 mr-1.5" />}
            {showSecrets ? 'Hide Secrets' : 'Show Secrets'}
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium whitespace-nowrap"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
            ) : (
              <Save className="w-3.5 h-3.5 mr-1.5" />
            )}
            Save Gateway Config
          </Button>
        </div>
      </div>

      {/* Live Gateway Status Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {summary.items.map((gw) => (
          <div
            key={gw.id}
            className="rounded-xl bg-[#111827] border border-slate-800 p-4 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-100">{gw.label}</span>
              {gw.enabled ? (
                gw.configured ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                )
              ) : (
                <XCircle className="w-4 h-4 text-slate-600 shrink-0" />
              )}
            </div>
            <div className="flex items-center justify-between text-xs">
              <span
                className={cn(
                  'font-medium',
                  gw.enabled
                    ? gw.configured
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                    : 'text-slate-500'
                )}
              >
                {gw.enabled ? (gw.configured ? 'Live & Ready' : 'Enabled · Add Keys') : 'Disabled'}
              </span>
              <span className="text-slate-500 font-mono text-[11px]">{gw.mode}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Provider Configuration Tabs */}
      <Tabs defaultValue="razorpay" className="w-full">
        <TabsList className="bg-[#111827] border border-slate-800 p-1 rounded-xl h-auto flex flex-wrap gap-1 w-full sm:w-fit">
          <TabsTrigger
            value="razorpay"
            className="data-[state=active]:bg-blue-600 data-[state=active]:text-white text-slate-300 text-xs font-medium px-4 py-2 rounded-lg"
          >
            Razorpay
          </TabsTrigger>
          <TabsTrigger
            value="upi"
            className="data-[state=active]:bg-emerald-600 data-[state=active]:text-white text-slate-300 text-xs font-medium px-4 py-2 rounded-lg"
          >
            Direct UPI / QR
          </TabsTrigger>
          <TabsTrigger
            value="cashfree"
            className="data-[state=active]:bg-sky-600 data-[state=active]:text-white text-slate-300 text-xs font-medium px-4 py-2 rounded-lg"
          >
            Cashfree
          </TabsTrigger>
          <TabsTrigger
            value="paytm"
            className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white text-slate-300 text-xs font-medium px-4 py-2 rounded-lg"
          >
            Paytm
          </TabsTrigger>
        </TabsList>

        {/* Razorpay */}
        <TabsContent value="razorpay" className="mt-5">
          <GatewayFormCard
            icon={Zap}
            title="Razorpay Checkout"
            description="Accept UPI, Cards, Netbanking, and Wallets for subscriptions and store orders."
            enabled={config.razorpay.enabled}
            onToggle={(v) => setConfig({ ...config, razorpay: { ...config.razorpay, enabled: v } })}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Key ID</Label>
                <Input
                  value={config.razorpay.keyId}
                  onChange={(e) =>
                    setConfig({ ...config, razorpay: { ...config.razorpay, keyId: e.target.value } })
                  }
                  placeholder="rzp_live_..."
                  className="h-10 bg-[#0B1120] border-slate-800 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Key Secret</Label>
                <Input
                  type={showSecrets ? 'text' : 'password'}
                  value={config.razorpay.keySecret}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      razorpay: { ...config.razorpay, keySecret: e.target.value },
                    })
                  }
                  placeholder="••••••••••••••••"
                  className="h-10 bg-[#0B1120] border-slate-800 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Merchant ID (Optional)</Label>
                <Input
                  value={config.razorpay.merchantId}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      razorpay: { ...config.razorpay, merchantId: e.target.value },
                    })
                  }
                  placeholder="M-123456"
                  className="h-10 bg-[#0B1120] border-slate-800 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Environment Mode</Label>
                <Select
                  value={config.razorpay.mode}
                  onValueChange={(v) =>
                    setConfig({ ...config, razorpay: { ...config.razorpay, mode: v } })
                  }
                >
                  <SelectTrigger className="h-10 bg-[#0B1120] border-slate-800 text-xs text-slate-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#0F172A] border-slate-800 text-slate-100">
                    <SelectItem value="test">Test (Sandbox)</SelectItem>
                    <SelectItem value="live">Live (Production)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </GatewayFormCard>
        </TabsContent>

        {/* Direct UPI / QR */}
        <TabsContent value="upi" className="mt-5">
          <GatewayFormCard
            icon={QrCode}
            title="Direct UPI / QR Collection"
            description="Zero-fee direct UPI ID for instant vendor subscription and wallet payments."
            enabled={config.upi.enabled}
            onToggle={(v) => setConfig({ ...config, upi: { ...config.upi, enabled: v } })}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Official Merchant UPI ID (VPA)</Label>
                <Input
                  value={config.upi.upiId}
                  onChange={(e) =>
                    setConfig({ ...config, upi: { ...config.upi, upiId: e.target.value } })
                  }
                  placeholder="business@okaxis"
                  className="h-10 bg-[#0B1120] border-slate-800 font-mono text-xs text-emerald-400"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Merchant Display Name</Label>
                <Input
                  value={config.upi.merchantName}
                  onChange={(e) =>
                    setConfig({ ...config, upi: { ...config.upi, merchantName: e.target.value } })
                  }
                  placeholder="Digital My Business"
                  className="h-10 bg-[#0B1120] border-slate-800 text-xs text-slate-100"
                />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs text-slate-300">Default Payment Note</Label>
                <Input
                  value={config.upi.note}
                  onChange={(e) =>
                    setConfig({ ...config, upi: { ...config.upi, note: e.target.value } })
                  }
                  placeholder="Subscription & Store Payment"
                  className="h-10 bg-[#0B1120] border-slate-800 text-xs text-slate-100"
                />
              </div>
            </div>
          </GatewayFormCard>
        </TabsContent>

        {/* Cashfree */}
        <TabsContent value="cashfree" className="mt-5">
          <GatewayFormCard
            icon={Banknote}
            title="Cashfree Payments"
            description="Automated settlements, subscriptions, and vendor payouts via Cashfree."
            enabled={config.cashfree.enabled}
            onToggle={(v) => setConfig({ ...config, cashfree: { ...config.cashfree, enabled: v } })}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">App ID</Label>
                <Input
                  value={config.cashfree.appId}
                  onChange={(e) =>
                    setConfig({ ...config, cashfree: { ...config.cashfree, appId: e.target.value } })
                  }
                  placeholder="CF_APP_..."
                  className="h-10 bg-[#0B1120] border-slate-800 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Secret Key</Label>
                <Input
                  type={showSecrets ? 'text' : 'password'}
                  value={config.cashfree.secretKey}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      cashfree: { ...config.cashfree, secretKey: e.target.value },
                    })
                  }
                  placeholder="••••••••••••••••"
                  className="h-10 bg-[#0B1120] border-slate-800 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Environment Mode</Label>
                <Select
                  value={config.cashfree.mode}
                  onValueChange={(v) =>
                    setConfig({ ...config, cashfree: { ...config.cashfree, mode: v } })
                  }
                >
                  <SelectTrigger className="h-10 bg-[#0B1120] border-slate-800 text-xs text-slate-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#0F172A] border-slate-800 text-slate-100">
                    <SelectItem value="sandbox">Sandbox</SelectItem>
                    <SelectItem value="production">Production</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </GatewayFormCard>
        </TabsContent>

        {/* Paytm */}
        <TabsContent value="paytm" className="mt-5">
          <GatewayFormCard
            icon={CreditCard}
            title="Paytm Business Gateway"
            description="Accept Paytm Wallet, UPI, and card payments across India."
            enabled={config.paytm.enabled}
            onToggle={(v) => setConfig({ ...config, paytm: { ...config.paytm, enabled: v } })}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Merchant ID (MID)</Label>
                <Input
                  value={config.paytm.merchantId}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      paytm: { ...config.paytm, merchantId: e.target.value },
                    })
                  }
                  className="h-10 bg-[#0B1120] border-slate-800 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Merchant Key</Label>
                <Input
                  type={showSecrets ? 'text' : 'password'}
                  value={config.paytm.merchantKey}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      paytm: { ...config.paytm, merchantKey: e.target.value },
                    })
                  }
                  className="h-10 bg-[#0B1120] border-slate-800 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Website Name</Label>
                <Input
                  value={config.paytm.website}
                  onChange={(e) =>
                    setConfig({ ...config, paytm: { ...config.paytm, website: e.target.value } })
                  }
                  placeholder="DEFAULT or WEBSTAGING"
                  className="h-10 bg-[#0B1120] border-slate-800 text-xs text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Industry Type</Label>
                <Input
                  value={config.paytm.industryType}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      paytm: { ...config.paytm, industryType: e.target.value },
                    })
                  }
                  placeholder="Retail"
                  className="h-10 bg-[#0B1120] border-slate-800 text-xs text-slate-100"
                />
              </div>
            </div>
          </GatewayFormCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function GatewayFormCard({
  icon: Icon,
  title,
  description,
  enabled,
  onToggle,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  enabled: boolean;
  onToggle: (v: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
      <div className="p-5 border-b border-slate-800 bg-[#0B1120]/60 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
            <Icon className={cn('w-4 h-4', enabled ? 'text-emerald-400' : 'text-slate-500')} />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-100 truncate">{title}</h3>
            <p className="text-xs text-slate-400 mt-0.5">{description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <span
            className={cn(
              'text-xs font-medium',
              enabled ? 'text-emerald-400' : 'text-slate-500'
            )}
          >
            {enabled ? 'Enabled' : 'Disabled'}
          </span>
          <Switch
            checked={enabled}
            onCheckedChange={onToggle}
            className="data-[state=checked]:bg-emerald-600 data-[state=unchecked]:bg-slate-700"
          />
        </div>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}
