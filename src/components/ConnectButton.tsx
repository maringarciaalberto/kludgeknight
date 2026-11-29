import { useState, useEffect } from 'react';
import { useDevices } from '../hooks/useDevices';
import { Spinner } from './Spinner';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { TriangleAlert } from 'lucide-react';
import { ERROR_MESSAGES } from '../constants/errorMessages';

export function ConnectButton() {
  const { requestDevice, isConnecting } = useDevices();
  const [isWebHIDSupported, setIsWebHIDSupported] = useState(true); // Assume supported during SSR
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsWebHIDSupported(typeof navigator !== 'undefined' && 'hid' in navigator);
  }, []);

  return (
    <div className="flex max-w-md flex-col items-start gap-4">
      <Button
        onClick={requestDevice}
        disabled={!isWebHIDSupported || isConnecting}
        size="lg"
        className="px-6 py-5 text-base"
      >
        {isConnecting && <Spinner size="md" className="text-primary-foreground" />}
        {isConnecting ? 'Connecting...' : 'Connect Keyboard'}
      </Button>

      {mounted && !isWebHIDSupported && (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {ERROR_MESSAGES.WEBHID_NOT_AVAILABLE}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
