import { useRef, useState } from 'react';
import { useToast } from '../hooks/useToast';
import { type FirmwareCode } from '../types/keycode';
import {
  getKeyInfoLabel,
  getMappingLabel,
  getPickerLabel,
  resolveLocale,
  loadLayoutChoice,
  loadOsChoice,
  saveLayoutChoice,
  saveOsChoice,
  type OsChoice,
} from '../utils/keyLabels';
import { LabelSelectors } from './LabelSelectors';
import { BackupControls } from './BackupControls';
import { ConfirmationPanel } from './ConfirmationPanel';
import { useKeyConfirmation } from '../hooks/useKeyConfirmation';
import { getKeyboardGeometry } from '../utils/keyboardGeometry';
import { getShortcutsFor } from '../utils/shortcuts';
import { KeyboardCanvas } from './KeyboardCanvas';
import { Spinner } from './Spinner';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { KeyboardDevice } from '../models/KeyboardDevice';
import type { ImageManifest } from '../utils/buildImageManifest';
import { ERROR_MESSAGES } from '../constants/errorMessages';
import { getRemapWarning, type RemapWarning } from '../utils/riskyRemap';
import {
  getKeyboardLayout,
  NAVIGATION_CLUSTER,
  NUMPAD_CLUSTER,
  ADDITIONAL_KEYS_LAYOUT,
  type KeyLayoutItem,
  type KeyboardRow,
} from '../utils/keyboardLayout';
import {
  Volume2,
  Volume1,
  VolumeX,
  SkipBack,
  Play,
  SkipForward,
  Square,
  SunMedium,
  SunDim,
} from 'lucide-react';

// Helper to get friendly key name (locale and OS aware)
function getKeyName(fwCode: FirmwareCode | undefined, locale: string | undefined, os: OsChoice): string {
  if (fwCode === undefined) return 'Unknown';
  return getMappingLabel(fwCode, locale, os);
}

// Map of icon names to components
const ICON_MAP: Record<string, React.ComponentType<{ className?: string; size?: number }>> = {
  Volume2,
  Volume1,
  VolumeX,
  SkipBack,
  Play,
  SkipForward,
  Square,
  SunMedium,
  SunDim,
};

// Helper to render a Lucide icon
function renderIcon(iconName: string, className?: string) {
  const Icon = ICON_MAP[iconName];
  if (!Icon) return null;
  return <Icon className={className} size={16} />;
}

export function KeyRemapperActionButton({ device }: { device: KeyboardDevice }) {
  const toast = useToast();
  const isDemo = !!device.isDemo;

  const handleResetAll = async () => {
    try {
      await device.clearAll();
      const message = isDemo ? 'All keys reset to default (Simulated)' : 'All keys reset to default';
      toast.showSuccess(message);
    } catch (err) {
      toast.showError(ERROR_MESSAGES.RESET_ALL_FAILED);
      console.error(err);
    }
  };

  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const isLoading = device.isMappingLoading;

  const handleResetClick = () => {
    setShowConfirmDialog(true);
  };

  const handleConfirmReset = async () => {
    setShowConfirmDialog(false);
    await handleResetAll();
  };

  return (
    <>
      <Button
        onClick={handleResetClick}
        disabled={isLoading}
        variant="outline"
        size="sm"
      >
        Reset All Keys to Default
      </Button>

      {showConfirmDialog && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <Card className="max-w-md w-full">
            <CardContent className="pt-6">
              <h3 className="text-lg font-semibold mb-2">Reset All Keys?</h3>
              <p className="text-sm text-muted-foreground mb-6">
                This will reset all key mappings to their default values. This action cannot be undone.
              </p>
              <div className="flex justify-end gap-3">
                <Button
                  onClick={() => setShowConfirmDialog(false)}
                  variant="outline"
                  size="sm"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleConfirmReset}
                  variant="destructive"
                  size="sm"
                >
                  Reset All Keys
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}

const PICKER_TABS = [
  { id: 'keys', name: 'Keys' },
  { id: 'shortcuts', name: 'Shortcuts' },
  { id: 'navigation', name: 'Navigation & numpad' },
  { id: 'media', name: 'Media & special' },
] as const;

type PickerTab = (typeof PICKER_TABS)[number]['id'];

const MODES = [
  { confirm: false, name: 'Remap' },
  { confirm: true, name: 'Confirm keys' },
] as const;

interface KeyRemapperProps {
  device: KeyboardDevice;
  imageManifest?: ImageManifest;
}

export function KeyRemapper({ device, imageManifest }: KeyRemapperProps) {
  const toast = useToast();
  const [selectedKeyIndex, setSelectedKeyIndex] = useState<number | null>(null);
  const [selectedTargetKey, setSelectedTargetKey] = useState<FirmwareCode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [remapWarning, setRemapWarning] = useState<RemapWarning | null>(null);
  const [layoutChoice, setLayoutChoice] = useState(loadLayoutChoice);
  const [osChoice, setOsChoice] = useState(loadOsChoice);
  const [isConfirmMode, setIsConfirmMode] = useState(false);
  const [pickerTab, setPickerTab] = useState<PickerTab>('keys');
  const containerRef = useRef<HTMLDivElement>(null);
  const confirmation = useKeyConfirmation({
    device,
    os: osChoice,
    active: isConfirmMode,
    keyIndex: selectedKeyIndex,
    containerRef,
  });
  // Confirmation marks only exist on the drawing, not on the product image.
  const canConfirm = getKeyboardGeometry(device.config.keys) !== null;
  const isDemo = !!device.isDemo;

  const applyRemap = async () => {
    if (selectedKeyIndex === null || selectedTargetKey === null) return;

    setError(null);
    try {
      await device.setMapping(selectedKeyIndex, selectedTargetKey);
      setSelectedTargetKey(null);
      const message = isDemo ? 'Key mapping updated successfully (Simulated)' : 'Key mapping updated successfully';
      toast.showSuccess(message);
    } catch (err) {
      setError(ERROR_MESSAGES.REMAP_FAILED);
      toast.showError(ERROR_MESSAGES.REMAP_FAILED);
      console.error('Remap error:', err);
    }
  };

  const handleConfirmRemap = async () => {
    if (selectedKeyIndex === null || selectedTargetKey === null) return;

    const defaultFw = device.config.keys.find(k => k.bIndex === selectedKeyIndex)?.keyInfo.fw;
    const warning = getRemapWarning(defaultFw, selectedTargetKey);
    if (warning) {
      setRemapWarning(warning);
      return;
    }
    await applyRemap();
  };

  const handleConfirmWarnedRemap = async () => {
    setRemapWarning(null);
    await applyRemap();
  };

  const handleSetToDefault = async () => {
    if (selectedKeyIndex === null) return;

    setError(null);
    try {
      await device.clearMapping(selectedKeyIndex);
      setSelectedTargetKey(null);
      const message = isDemo ? 'Key reset to default (Simulated)' : 'Key reset to default';
      toast.showSuccess(message);
    } catch (err) {
      setError(ERROR_MESSAGES.RESET_KEY_FAILED);
      toast.showError(ERROR_MESSAGES.RESET_KEY_FAILED);
      console.error(err);
    }
  };

  const handleClearSelection = () => {
    confirmation.resetAttempt();
    setSelectedKeyIndex(null);
    setSelectedTargetKey(null);
    setError(null);
  };

  const handleKeyClick = (keyIndex: number) => {
    confirmation.resetAttempt();
    setSelectedKeyIndex(keyIndex);
    setSelectedTargetKey(null);
    setError(null);
  };

  const currentMapping = selectedKeyIndex !== null ? device.getMapping(selectedKeyIndex) : undefined;
  const defaultKeyInfo = selectedKeyIndex !== null
    ? device.config.keys.find(k => k.bIndex === selectedKeyIndex)?.keyInfo
    : undefined;
  const locale = resolveLocale(layoutChoice, device.config.locale);
  const defaultKeyLabel = defaultKeyInfo
    ? getKeyInfoLabel(defaultKeyInfo, locale, osChoice)
    : undefined;

  const isLoading = device.isMappingLoading;

  const labelSelectors = (
    <LabelSelectors
      layout={layoutChoice}
      os={osChoice}
      onLayoutChange={(choice) => {
        setLayoutChoice(choice);
        saveLayoutChoice(choice);
      }}
      onOsChange={(choice) => {
        confirmation.resetAttempt();
        setOsChoice(choice);
        saveOsChoice(choice);
      }}
    />
  );

  const setMode = (confirm: boolean) => {
    if (confirm === isConfirmMode) return;
    handleClearSelection();
    setIsConfirmMode(confirm);
  };

  const shownTarget = selectedTargetKey ?? currentMapping;
  const toHex = (fw: FirmwareCode) => `0x${fw.toString(16).toUpperCase().padStart(4, '0')}`;

  // Render a keyboard row
  const renderKeyboardRow = (row: KeyboardRow, rowIndex: number | string, allowWrap: boolean = false) => {
    return (
      <div key={rowIndex} className={`flex gap-1 ${allowWrap ? 'flex-wrap' : ''} ${row.rowClass || ''}`}>
        {row.keys.map((item, keyIndex) => {
          if (item.isPlaceholder) {
            // Render a spacer
            return (
              <div
                key={`spacer-${keyIndex}`}
                style={{ width: `${(item.width || 1) * 2.5}rem` }}
              />
            );
          }

          if (!item.keyInfo) return null;

          const keyInfo = item.keyInfo;
          const isSelected = selectedTargetKey === keyInfo.fw;
          const isCurrent = currentMapping === keyInfo.fw;
          const displayLabel = getPickerLabel(keyInfo, item.displayLabel, locale, osChoice);

          // Width: 0 means auto-width (fit content), otherwise use minimum width
          // Height: Match numpad grid height
          const style: React.CSSProperties = {};

          if (item.width === 0) {
            // Auto-width: no width constraint
          } else {
            // Use minWidth instead of width to allow horizontal expansion
            style.minWidth = `${(item.width || 1) * 2.5}rem`;
          }

          // Set fixed height to match numpad grid rows
          if (item.rowSpan && item.rowSpan > 1) {
            // Height = (rowSpan * 2rem) + ((rowSpan - 1) * 0.25rem gap)
            style.height = `calc(${item.rowSpan} * 2rem + ${item.rowSpan - 1} * 0.25rem)`;
          } else {
            // Standard key height matches numpad grid row height
            style.height = '2rem';
          }

          return (
            <button
              key={keyInfo.vk}
              onClick={() => setSelectedTargetKey(keyInfo.fw)}
              disabled={selectedKeyIndex === null}
              className={`px-2 py-1 text-xs border rounded transition-colors cursor-pointer flex items-center justify-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed shrink-0 whitespace-nowrap ${
                isSelected
                  ? 'bg-primary text-primary-foreground border-primary'
                  : isCurrent
                  ? 'bg-primary/20 border-primary text-primary'
                  : 'bg-background border-border hover:bg-accent text-foreground'
              }`}
              style={style}
              title={getKeyInfoLabel(keyInfo, locale, osChoice)}
            >
              {item.iconName && renderIcon(item.iconName)}
              <span>{displayLabel}</span>
            </button>
          );
        })}
      </div>
    );
  };

  // Render numpad with CSS Grid to support rowspan
  const renderNumpadGrid = () => {
    // Manually define grid positions for numpad keys
    // Grid is 4 columns x 5 rows
    const gridKeys: Array<{
      item: KeyLayoutItem;
      row: number;
      col: number;
      colSpan: number;
      rowSpan: number;
    }> = [];

    // Row 1: Lock, /, *, -
    NUMPAD_CLUSTER[0].keys.forEach((item, idx) => {
      gridKeys.push({ item, row: 0, col: idx, colSpan: 1, rowSpan: 1 });
    });

    // Row 2: 7, 8, 9, + (+ spans 2 rows)
    NUMPAD_CLUSTER[1].keys.forEach((item, idx) => {
      gridKeys.push({
        item,
        row: 1,
        col: idx,
        colSpan: 1,
        rowSpan: item.rowSpan || 1,
      });
    });

    // Row 3: 4, 5, 6 (column 3 is occupied by +)
    NUMPAD_CLUSTER[2].keys.forEach((item, idx) => {
      gridKeys.push({ item, row: 2, col: idx, colSpan: 1, rowSpan: 1 });
    });

    // Row 4: 1, 2, 3, Enter (Enter spans 2 rows)
    NUMPAD_CLUSTER[3].keys.forEach((item, idx) => {
      gridKeys.push({
        item,
        row: 3,
        col: idx,
        colSpan: 1,
        rowSpan: item.rowSpan || 1,
      });
    });

    // Row 5: 0 (spans 2 cols), . (column 3 is occupied by Enter)
    // 0 is double width (spans columns 0-1), . is in column 2
    gridKeys.push({ item: NUMPAD_CLUSTER[4].keys[0], row: 4, col: 0, colSpan: 2, rowSpan: 1 });
    gridKeys.push({ item: NUMPAD_CLUSTER[4].keys[1], row: 4, col: 2, colSpan: 1, rowSpan: 1 });

    return (
      <div
        className="grid gap-1"
        style={{
          gridTemplateColumns: 'repeat(4, 3.125rem)', // 4 columns, each 1.25 * 2.5rem
          gridTemplateRows: 'repeat(5, 2rem)', // 5 rows, reduced height to match nav keys
        }}
      >
        {gridKeys.map(({ item, row, col, colSpan, rowSpan }) => {
          if (!item.keyInfo) return null;

          const keyInfo = item.keyInfo;
          const isSelected = selectedTargetKey === keyInfo.fw;
          const isCurrent = currentMapping === keyInfo.fw;
          const displayLabel = getPickerLabel(keyInfo, item.displayLabel, locale, osChoice);

          return (
            <button
              key={keyInfo.vk}
              onClick={() => setSelectedTargetKey(keyInfo.fw)}
              disabled={selectedKeyIndex === null}
              className={`px-2 py-1 text-xs border rounded transition-colors cursor-pointer flex items-center justify-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed ${
                isSelected
                  ? 'bg-primary text-primary-foreground border-primary'
                  : isCurrent
                  ? 'bg-primary/20 border-primary text-primary'
                  : 'bg-background border-border hover:bg-accent text-foreground'
              }`}
              style={{
                gridColumn: `${col + 1} / span ${colSpan}`,
                gridRow: `${row + 1} / span ${rowSpan}`,
              }}
              title={getKeyInfoLabel(keyInfo, locale, osChoice)}
            >
              {item.iconName && renderIcon(item.iconName)}
              <span>{displayLabel}</span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-4" ref={containerRef}>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* View settings on the left, what you can do with the keymap on the right */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3">
        {labelSelectors}
        <div className="flex flex-wrap items-center gap-2">
          {canConfirm && (
            <div className="inline-flex rounded-lg border border-border bg-muted p-1" role="group" aria-label="Keyboard mode">
              {MODES.map(mode => (
                <button
                  key={mode.name}
                  onClick={() => setMode(mode.confirm)}
                  aria-pressed={isConfirmMode === mode.confirm}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium transition-colors ${
                    isConfirmMode === mode.confirm
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {mode.name}
                </button>
              ))}
            </div>
          )}
          <span className="hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
          <BackupControls device={device} />
          <KeyRemapperActionButton device={device} />
        </div>
      </div>

      {/* Same place as the Lighting apply bar; stays on screen while choosing a function further down */}
      <div className="sticky top-2 z-30">
        {isConfirmMode ? (
          <ConfirmationPanel
            os={osChoice}
            keyName={selectedKeyIndex === null || !defaultKeyInfo
              ? null
              : getKeyName(currentMapping ?? defaultKeyInfo.fw, locale, osChoice)}
            expected={confirmation.expected}
            attempt={confirmation.attempt}
            isConfirmed={selectedKeyIndex !== null && confirmation.marks.has(selectedKeyIndex)}
            isRemapped={confirmation.isRemappedKey}
            confirmedCount={confirmation.marks.size}
            totalCount={device.config.keys.length}
            onRetry={confirmation.resetAttempt}
            onConfirmByHand={confirmation.confirmByHand}
            onRemove={confirmation.removeConfirmation}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 shadow-md">
            <div className="min-w-0" aria-live="polite">
              {selectedKeyIndex === null ? (
                <p className="text-sm text-muted-foreground">Select a key on the keyboard below to change what it does.</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="text-base px-3 py-1">{defaultKeyLabel || 'Unknown'}</Badge>
                    {shownTarget !== undefined ? (
                      <>
                        <span className="text-muted-foreground" aria-label="does">→</span>
                        <Badge variant={selectedTargetKey !== null ? 'default' : 'outline'} className="text-base px-3 py-1">
                          {getKeyName(shownTarget, locale, osChoice)}
                        </Badge>
                      </>
                    ) : (
                      <span className="text-sm text-muted-foreground">Choose its new function under the keyboard.</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Key {selectedKeyIndex}
                    {defaultKeyInfo && `, code ${toHex(defaultKeyInfo.fw)}`}
                    {shownTarget !== undefined && ` to ${toHex(shownTarget)}`}
                  </p>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={handleClearSelection}
                disabled={selectedKeyIndex === null || isLoading}
                variant="ghost"
                size="sm"
              >
                Clear selection
              </Button>
              <Button
                onClick={handleSetToDefault}
                disabled={selectedKeyIndex === null || isLoading}
                variant="outline"
                size="sm"
                title={selectedKeyIndex !== null ? `Reset to default: ${defaultKeyLabel || 'Unknown'}` : 'Select a key first'}
              >
                Set to Default
              </Button>
              <Button
                onClick={handleConfirmRemap}
                disabled={selectedKeyIndex === null || selectedTargetKey === null || isLoading}
                size="sm"
                className="min-w-24"
              >
                {isLoading && <Spinner size="sm" className="text-primary-foreground" />}
                Apply
              </Button>
            </div>
          </div>
        )}
      </div>

      <div>
        <KeyboardCanvas
          confirmations={confirmation.marks}
          device={device}
          onKeyClick={handleKeyClick}
          selectedKeyIndex={selectedKeyIndex ?? undefined}
          imageManifest={imageManifest}
          locale={locale}
          os={osChoice}
        />
        <p className="mt-2 text-sm text-muted-foreground">
          The keyboard has a single keymap: every remap applies to both its Mac and Windows modes.
        </p>
      </div>

      {!isConfirmMode && (
        <section aria-label="Functions you can assign" className="rounded-lg border border-border">
          <div className="flex flex-wrap gap-1 border-b border-border px-2 pt-2" role="tablist" aria-label="Kinds of function">
            {PICKER_TABS.map(tab => (
              <button
                key={tab.id}
                id={`picker-tab-${tab.id}`}
                role="tab"
                aria-selected={pickerTab === tab.id}
                aria-controls="picker-panel"
                onClick={() => setPickerTab(tab.id)}
                className={`-mb-px cursor-pointer whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                  pickerTab === tab.id
                    ? 'border-primary text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.name}
              </button>
            ))}
          </div>

          <div id="picker-panel" role="tabpanel" aria-labelledby={`picker-tab-${pickerTab}`} className="min-h-72 p-4">
            {pickerTab === 'keys' && (
              <div className="overflow-x-auto">
                <div className="mx-auto w-fit space-y-1">
                  {getKeyboardLayout(!!locale, osChoice).map((row, idx) => renderKeyboardRow(row, idx))}
                </div>
              </div>
            )}

            {pickerTab === 'shortcuts' && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  One key sends the whole shortcut. Showing the {osChoice === 'mac' ? 'Mac' : 'Windows'} versions;
                  change System to see the others.
                </p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {getShortcutsFor(osChoice).map(shortcut => (
                    <Button
                      key={shortcut.fw}
                      onClick={() => setSelectedTargetKey(shortcut.fw)}
                      disabled={selectedKeyIndex === null}
                      variant={selectedTargetKey === shortcut.fw ? 'default' : 'outline'}
                      aria-pressed={selectedTargetKey === shortcut.fw}
                      className={`justify-between ${currentMapping === shortcut.fw && selectedTargetKey !== shortcut.fw ? 'border-primary text-primary' : ''}`}
                    >
                      {shortcut.name}
                      <span className="font-mono text-xs opacity-70">{shortcut.keys}</span>
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {pickerTab === 'navigation' && (
              <div className="mx-auto flex w-fit flex-wrap items-start gap-8">
                <div className="space-y-1">
                  {NAVIGATION_CLUSTER.map((row, idx) => renderKeyboardRow(row, `nav-${idx}`))}
                </div>
                <div>{renderNumpadGrid()}</div>
              </div>
            )}

            {pickerTab === 'media' && (
              <div className="space-y-3">
                {ADDITIONAL_KEYS_LAYOUT.map((row, idx) => renderKeyboardRow(row, `special-${idx}`, true))}
              </div>
            )}
          </div>
        </section>
      )}

      {remapWarning && (
        <div
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="remap-warning-title"
        >
          <Card className="max-w-md w-full">
            <CardContent className="pt-6">
              {remapWarning === 'replace-fn' ? (
                <>
                  <h3 id="remap-warning-title" className="text-lg font-semibold mb-2">Replace the Fn key?</h3>
                  <div className="text-sm text-muted-foreground mb-6 space-y-2">
                    <p>
                      Replacing the Fn key is risky and <strong>may be irreversible</strong>. It can disable
                      Fn combinations such as media keys, lighting and mode switching.
                    </p>
                    <p>
                      This app cannot read the keyboard&apos;s current state, and it has not been verified that
                      &quot;Reset All Keys to Default&quot; can undo this change. Continue only if you accept the risk.
                    </p>
                  </div>
                </>
              ) : remapWarning === 'replace-modifier' ? (
                <>
                  <h3 id="remap-warning-title" className="text-lg font-semibold mb-2">Remap this modifier key?</h3>
                  <p className="text-sm text-muted-foreground mb-6">
                    The keyboard has a single keymap for its Mac and Windows modes. Ctrl, Alt and Win/Cmd keys
                    can differ between those modes, but once remapped this key will do the same in both.
                  </p>
                </>
              ) : (
                <>
                  <h3 id="remap-warning-title" className="text-lg font-semibold mb-2">Assign Fn to this key?</h3>
                  <p className="text-sm text-muted-foreground mb-6">
                    This probably won&apos;t work as a real Fn key: in our tests, assigning Fn to another key did
                    not activate Fn combinations such as media keys, lighting or mode switching. Your original Fn
                    key is not affected.
                  </p>
                </>
              )}
              <div className="flex justify-end gap-3">
                <Button
                  onClick={() => setRemapWarning(null)}
                  variant="outline"
                  size="sm"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleConfirmWarnedRemap}
                  variant={remapWarning === 'replace-fn' ? 'destructive' : 'default'}
                  size="sm"
                >
                  {remapWarning === 'replace-fn'
                    ? 'Replace anyway'
                    : remapWarning === 'assign-fn' ? 'Assign anyway' : 'Remap anyway'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
