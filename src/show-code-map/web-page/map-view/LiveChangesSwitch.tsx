interface Props {
  isOn: boolean;
  onLiveChangesToggle: (isOn: boolean) => void;
}

// The switch «Live changes» in the header (S30). On: each feature with uncommitted files pulses in
// amber and has «✎ edited». Off: the page shows no uncommitted change. Enter and Space toggle it.
export function LiveChangesSwitch({ isOn, onLiveChangesToggle }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      className={`page-button live-changes-switch${isOn ? ' live-changes-switch--on' : ''}`}
      title="Show the features with changes that are not in a commit yet"
      onClick={() => onLiveChangesToggle(!isOn)}
    >
      <span className="live-changes-switch__track" aria-hidden="true">
        <span className="live-changes-switch__thumb" />
      </span>
      Live changes
    </button>
  );
}
