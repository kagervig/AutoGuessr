// The steering wheel mark printed on the pack and on the back of every card.
export function SteeringWheel() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="41" fill="none" stroke="currentColor" strokeWidth="9" />
      <circle cx="50" cy="53" r="11" fill="currentColor" />
      <path d="M13 45q37-11 74 0l-2 9q-16-3-26 2H41q-10-5-26-2zM45 61h10l3 29H42z" fill="currentColor" />
    </svg>
  );
}
