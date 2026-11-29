import { useState, useRef, useEffect } from 'react';
import type { KeyboardDevice } from '../models/KeyboardDevice';
import { KeyRemapper } from './KeyRemapper';
import { LightingControls } from './LightingControls';
import { KeyboardSelector } from './KeyboardSelector';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TriangleAlert, ExternalLink } from 'lucide-react';
import type { ImageManifest } from '../utils/buildImageManifest';
import { useDevices } from '../hooks/useDevices';
import { getRKDevices } from '../utils/rkConfig';
import { isRKWebSoftwareSupported, RK_WEB_SOFTWARE_URL } from '../constants/rkWebSoftware';

type Tab = 'keys' | 'lighting';

const TABS: { id: Tab; name: string }[] = [
  { id: 'keys', name: 'Key Mapping' },
  { id: 'lighting', name: 'Lighting' },
];

interface DeviceEditorProps {
  device: KeyboardDevice;
  imageManifest?: ImageManifest;
  onDisconnect: (device: KeyboardDevice) => Promise<void>;
}

export function DeviceEditor({ device, imageManifest, onDisconnect }: DeviceEditorProps) {
  const [activeTab, setActiveTab] = useState<Tab>('keys');
  const lightingTabVisitedRef = useRef(false);
  const [showKeyboardSwitcher, setShowKeyboardSwitcher] = useState(false);
  const [keyboards, setKeyboards] = useState<Array<{ pid: string; name: string }>>([]);
  const { switchDemoKeyboard } = useDevices();

  const isDemo = !!device.isDemo;

  // Load keyboards for switcher
  useEffect(() => {
    if (isDemo) {
      getRKDevices().then(devices => {
        const kbList = Array.from(devices.entries()).map(([pid, name]) => ({ pid, name }));
        setKeyboards(kbList);
      });
    }
  }, [isDemo]);

  // Track when lighting tab is visited for the first time
  if (activeTab === 'lighting') {
    lightingTabVisitedRef.current = true;
  }

  const handleSwitchKeyboard = async (pid: string) => {
    await switchDemoKeyboard(pid);
    setShowKeyboardSwitcher(false);
  };

  return (
    <div className="space-y-4">
      {isDemo && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-accent bg-accent/50 px-4 py-2 text-sm text-accent-foreground">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p><strong>Demo mode.</strong> No keyboard is connected: changes are simulated, not saved, and nothing is written to hardware.</p>
        </div>
      )}

      <Card className="gap-0 py-0">
        {/* Workspace bar: which keyboard, what you are editing, and how to leave */}
        <div className="grid items-center gap-3 border-b border-border px-4 py-3 sm:px-6 md:grid-cols-[1fr_auto_1fr]">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-card-foreground">{device.config.name}</h2>
            <p className="text-xs text-muted-foreground">
              {isDemo ? 'Demo keyboard' : 'Connected'}, VID {device.hidDevice.vendorId.toString(16).toUpperCase().padStart(4, '0')}, PID {device.config.pid.toUpperCase()}
            </p>
          </div>

          {device.config.lightEnabled ? (
            <div className="inline-flex justify-self-start rounded-lg border border-border bg-muted p-1 md:justify-self-center" role="tablist" aria-label="Device configuration tabs">
              {TABS.map(tab => (
                <button
                  key={tab.id}
                  id={`${tab.id}-tab`}
                  onClick={() => setActiveTab(tab.id)}
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  aria-controls={`${tab.id}-panel`}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-5 py-1.5 text-sm font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                  }`}
                >
                  {tab.name}
                </button>
              ))}
            </div>
          ) : <div />}

          <div className="flex items-center gap-2 md:justify-self-end">
            {isDemo && (
              <Button
                onClick={() => setShowKeyboardSwitcher(!showKeyboardSwitcher)}
                variant="secondary"
                size="sm"
                aria-expanded={showKeyboardSwitcher}
              >
                Switch Keyboard
              </Button>
            )}
            <Button onClick={() => onDisconnect(device)} variant="outline" size="sm">
              {isDemo ? 'Exit Demo' : 'Disconnect'}
            </Button>
          </div>
        </div>

        {isDemo && showKeyboardSwitcher && (
          <div className="border-b border-border px-4 py-4 sm:px-6">
            <KeyboardSelector
              keyboards={keyboards}
              onSelect={handleSwitchKeyboard}
              currentPid={device.config.pid}
              showRandom={true}
            />
          </div>
        )}

        <CardContent className="px-4 py-5 sm:px-6">
          <div
            id="keys-panel"
            role="tabpanel"
            aria-labelledby="keys-tab"
            className={activeTab === 'keys' ? '' : 'hidden'}
          >
            <KeyRemapper device={device} imageManifest={imageManifest} />
          </div>
          {/* Lazy load lighting tab - only mount on first visit, then keep mounted */}
          {device.config.lightEnabled && lightingTabVisitedRef.current && (
            <div
              id="lighting-panel"
              role="tabpanel"
              aria-labelledby="lighting-tab"
              className={activeTab === 'lighting' ? '' : 'hidden'}
            >
              <LightingControls device={device} initialSettings={device.lightingSettings} />
            </div>
          )}
        </CardContent>
      </Card>

      {isRKWebSoftwareSupported(device.config.pid) && (
        <p className="flex items-start gap-2 px-1 text-sm text-muted-foreground">
          <ExternalLink className="mt-0.5 h-4 w-4 shrink-0" />
          <span>This keyboard is also supported by <a href={RK_WEB_SOFTWARE_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">RK&apos;s official web configurator</a>, which has full support for macros and media keys.</span>
        </p>
      )}
    </div>
  );
}
