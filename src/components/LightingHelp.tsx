/** Explains how lighting set from the app and from the keyboard interact. */
export function LightingHelp({ pid }: { pid: string }) {
  return (
    <section
      aria-labelledby="lighting-help-title"
      className="w-full rounded-lg border border-border bg-muted/40 p-4 text-sm text-card-foreground"
    >
      <h3 id="lighting-help-title" className="font-semibold mb-2">How lighting works</h3>
      <ul className="list-disc pl-5 space-y-1">
        <li>
          Opening this tab and changing the controls sends nothing. <strong>Apply to keyboard</strong> sends
          everything selected: mode, speed, brightness, color and sleep timer.
        </li>
        <li>
          The app cannot read the keyboard. It shows the last settings applied from this browser, or defaults,
          which may not be what the keyboard is doing.
        </li>
        <li>
          If you then change the mode from the keyboard, it replaces the mode you applied here, and this page
          does not notice. To go back to your selection, press <strong>Apply to keyboard</strong> again.
        </li>
        <li>
          &quot;Reset All Keys to Default&quot; does not reset lighting, and key mapping backups do not include it.
        </li>
      </ul>

      {pid.toLowerCase() === '0049' && (
        <div className="mt-3">
          <h4 className="font-semibold mb-1">On this model (RK837)</h4>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              From the keyboard, according to its manual: <strong>Fn + \ |</strong> changes the mode (the Ç key
              in a Spanish layout), <strong>Fn + ↑ / ↓</strong> the brightness,{' '}
              <strong>Fn + → / ←</strong> the speed and <strong>Fn + , &lt;</strong> the color.
            </li>
            <li>
              Observed: the color applied here stays when you change modes from the keyboard, and single-color
              effects use it. Changing lighting did not affect the key remaps.
            </li>
            <li>
              To keep every key lit and switch the light off and on: apply the <strong>Steady</strong> mode, then
              use <strong>Fn + ↓</strong> and <strong>Fn + ↑</strong>.
            </li>
          </ul>
        </div>
      )}
    </section>
  );
}
