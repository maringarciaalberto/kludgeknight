import { useState } from 'react';
import { useToast } from '../hooks/useToast';
import type { KeyboardDevice } from '../models/KeyboardDevice';
import type { LightingMode } from '../types/keyboard';
import type { StandardLightingSettings } from '../models/LightingCodec';
import { Slider } from '@/components/ui/slider';
import { LightingNotSupportedError, RGBNotSupportedError } from '../errors/KludgeKnightErrors';
import { ERROR_MESSAGES } from '../constants/errorMessages';
import { ColorWheel } from './ColorWheel';
import { Button } from '@/components/ui/button';
import { Spinner } from './Spinner';
import { LightingHelp } from './LightingHelp';

const SPEED_LABELS = ['Very Slow', 'Slow', 'Normal', 'Fast', 'Very Fast'];
const SLEEP_LABELS = ['5 min', '10 min', '20 min', '30 min', 'Off'];

interface LightingControlsProps {
  device: KeyboardDevice;
  initialSettings: StandardLightingSettings | null;
}

export function LightingControls({ device, initialSettings }: LightingControlsProps) {
  const toast = useToast();
  const [settings, setSettings] = useState<StandardLightingSettings | null>(initialSettings);
  const [applied, setApplied] = useState<StandardLightingSettings | null>(initialSettings);
  const [isApplying, setIsApplying] = useState(false);

  const isDemo = !!device.isDemo;
  const selectedModeIndex = settings?.modeIndex ?? null;

  // Nothing is written until the user asks for it: the app cannot read the
  // keyboard's lighting, so sending on open would silently overwrite it.
  const handleApply = async () => {
    if (!settings) return;

    const sent = settings;
    setIsApplying(true);
    try {
      await device.setLighting(sent);
      setApplied(sent);
      toast.showSuccess(isDemo ? 'Lighting applied (Simulated)' : 'Lighting applied');
    } catch (error) {
      console.error('Failed to update lighting:', error);

      // Provide specific error message based on error type
      let errorMessage: string = ERROR_MESSAGES.LIGHTING_UPDATE_FAILED;
      if (error instanceof LightingNotSupportedError) {
        errorMessage = ERROR_MESSAGES.LIGHTING_NOT_SUPPORTED;
      } else if (error instanceof RGBNotSupportedError) {
        errorMessage = ERROR_MESSAGES.RGB_NOT_SUPPORTED;
      }

      toast.showError(errorMessage);
      // The selection stays so it can be retried
    } finally {
      setIsApplying(false);
    }
  };

  if (!device || !device.config.lightEnabled || !settings) {
    return null;
  }

  const speed = [settings.speed];
  const brightness = [settings.brightness];
  const color = settings.color;
  const randomColor = settings.randomColor;
  const sleep = [settings.sleep];

  const setSelectedModeIndex = (modeIndex: number) => {
    if (settings) setSettings({ ...settings, modeIndex });
  };

  const setSpeed = (newSpeed: number[]) => {
    if (settings) setSettings({ ...settings, speed: newSpeed[0] });
  };

  const setBrightness = (newBrightness: number[]) => {
    if (settings) setSettings({ ...settings, brightness: newBrightness[0] });
  };

  const setColor = (newColor: { r: number; g: number; b: number }) => {
    if (settings) setSettings({ ...settings, color: newColor });
  };

  const setRandomColor = (newRandomColor: boolean) => {
    if (settings) setSettings({ ...settings, randomColor: newRandomColor });
  };

  const setSleep = (newSleep: number[]) => {
    if (settings) setSettings({ ...settings, sleep: newSleep[0] });
  };

  const currentMode = device.config.lightingModes.find(m => m.index === selectedModeIndex);
  const flags = currentMode?.flags;
  const isOffMode = currentMode?.name.toLowerCase().includes('off') || false;

  // Both objects keep the same property order, so their JSON can be compared.
  const hasChanges = JSON.stringify(settings) !== JSON.stringify(applied);

  const colorHex = `#${color.r.toString(16).padStart(2, '0')}${color.g.toString(16).padStart(2, '0')}${color.b.toString(16).padStart(2, '0')}`;

  return (
    <div className="space-y-4">
      {/* Same place and behaviour as the action bar of Key Mapping */}
      <div className="sticky top-2 z-30 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 shadow-md">
        <p className="text-sm text-card-foreground" aria-live="polite">
          {hasChanges
            ? <strong>You have changes that have not been applied.</strong>
            : <span className="text-muted-foreground">No pending changes. Nothing is sent until you apply.</span>}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setSettings(applied)} disabled={!hasChanges || isApplying} variant="ghost" size="sm">
            Discard changes
          </Button>
          <Button onClick={handleApply} disabled={isApplying} size="sm">
            {isApplying && <Spinner size="sm" className="text-primary-foreground" />}
            Apply to keyboard
          </Button>
        </div>
      </div>

      <LightingHelp pid={device.config.pid} />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="effect-title" className="rounded-lg border border-border p-4">
          <div className="mb-3 flex items-baseline gap-2">
            <h3 id="effect-title" className="text-sm font-semibold text-foreground">Lighting mode</h3>
            <span className="text-xs text-muted-foreground">
              {device.config.rgb ? 'RGB' : 'Single-color'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="listbox" aria-labelledby="effect-title">
            {device.config.lightingModes.map((mode: LightingMode) => (
              <button
                key={mode.index}
                onClick={() => setSelectedModeIndex(mode.index)}
                role="option"
                aria-selected={mode.index === selectedModeIndex}
                className={`min-h-11 cursor-pointer rounded-md border px-3 py-2 text-left text-sm transition-colors ${
                  mode.index === selectedModeIndex
                    ? 'border-primary bg-primary font-medium text-primary-foreground'
                    : 'border-border bg-background text-foreground hover:bg-accent'
                }`}
              >
                {mode.name.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </section>

        <section aria-label="Settings of the selected mode" className="space-y-6 rounded-lg border border-border p-4">
        {/* Sleep timer */}
        {!isOffMode && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="sleep-timer" className="text-sm font-medium text-foreground">Sleep Timer</label>
              <span className="text-sm text-muted-foreground">{SLEEP_LABELS[sleep[0] - 1]}</span>
            </div>
            <Slider
              id="sleep-timer"
              value={sleep}
              onValueChange={setSleep}
              min={1}
              max={5}
              step={1}
              aria-label="Sleep timer"
            />
          </div>
        )}

        {/* Speed slider */}
        {flags?.speed && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="speed-slider" className="text-sm font-medium text-foreground">Speed</label>
              <span className="text-sm text-muted-foreground">{SPEED_LABELS[speed[0] - 1]}</span>
            </div>
            <Slider
              id="speed-slider"
              value={speed}
              onValueChange={setSpeed}
              min={1}
              max={5}
              step={1}
              aria-label="Lighting speed"
            />
          </div>
        )}

        {/* Brightness slider */}
        {flags?.brightness && (
          <div className="space-y-3">
            <label htmlFor="brightness-slider" className="text-sm font-medium text-foreground">Brightness</label>
            <Slider
              id="brightness-slider"
              value={brightness}
              onValueChange={setBrightness}
              min={0}
              max={5}
              step={1}
              aria-label="Lighting brightness"
            />
          </div>
        )}

        {/* Color mode selector */}
        {flags?.random && (
          <div className="space-y-3">
            <span id="color-mode-label" className="text-sm font-medium text-foreground block">Color mode</span>
            <div className="inline-flex bg-muted border border-border rounded-lg p-0.5" role="group" aria-labelledby="color-mode-label">
              <button
                onClick={() => setRandomColor(false)}
                aria-pressed={!randomColor}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
                  !randomColor
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                }`}
              >
                Custom
              </button>
              <button
                onClick={() => setRandomColor(true)}
                aria-pressed={randomColor}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
                  randomColor
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                }`}
              >
                Random
              </button>
            </div>
          </div>
        )}

        {/* Color picker */}
        {flags?.colorPicker && (
          <div className={`space-y-3 transition-opacity ${randomColor ? 'opacity-40 pointer-events-none' : ''}`} aria-disabled={randomColor}>
            <span id="color-picker-label" className="text-sm font-medium text-foreground">Color</span>
            <div className="flex flex-col items-start gap-3">
              <ColorWheel color={color} onChange={setColor} size={200} />
              <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="color-picker-label">
                {[
                  { name: 'White', r: 255, g: 255, b: 255 },
                  { name: 'Red', r: 255, g: 0, b: 0 },
                  { name: 'Orange', r: 255, g: 165, b: 0 },
                  { name: 'Yellow', r: 255, g: 255, b: 0 },
                  { name: 'Green', r: 0, g: 255, b: 0 },
                  { name: 'Cyan', r: 0, g: 255, b: 255 },
                  { name: 'Blue', r: 0, g: 0, b: 255 },
                  { name: 'Magenta', r: 255, g: 0, b: 255 },
                ].map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => setColor({ r: preset.r, g: preset.g, b: preset.b })}
                    className="w-7 h-7 rounded border-2 border-border hover:border-primary transition-colors"
                    style={{ backgroundColor: `rgb(${preset.r}, ${preset.g}, ${preset.b})` }}
                    title={preset.name}
                    aria-label={`Set color to ${preset.name}`}
                  />
                ))}
              </div>
              <span className="text-sm font-mono text-muted-foreground" aria-live="polite">{colorHex.toUpperCase()}</span>
            </div>
          </div>
        )}

        {/* Empty state message if no controls */}
        {!flags?.speed && !flags?.brightness && !flags?.colorPicker && !flags?.random && isOffMode && (
          <div className="text-sm text-muted-foreground italic">
            No additional controls available for this mode.
          </div>
        )}
        </section>
      </div>
    </div>
  );
}
