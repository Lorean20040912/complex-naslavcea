/** Small simple white icons for the social buttons (drawn here, no outside files). */
const PATHS: Record<string, string> = {
  // Facebook "f"
  fb: "M14 6.5h3v-4h-3c-2.8 0-4.5 1.8-4.5 4.6v2.4H7v4h2.5v8h4v-8h3l.5-4h-3.5V7.3c0-.5.3-.8.5-.8z",
  // Instagram camera
  ig: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zm0 2a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H7zm5 3.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zm0 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM17.3 5.6a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2z",
  // speech bubble with handset (WhatsApp)
  wa: "M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5zm0 2a7.5 7.5 0 1 1-3.9 13.9l-.4-.2-2.3.6.6-2.2-.2-.4A7.5 7.5 0 0 1 12 4.5zM9.2 7.6c-.3 0-.7.1-1 .5-.3.4-1 1-1 2.5s1.1 2.9 1.2 3.1c.2.2 2.1 3.3 5.2 4.5 2.6 1 3.1.8 3.7.7.6-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4l-.6-.4-1.9-.9c-.3-.1-.5-.1-.7.1l-.9 1.1c-.2.2-.3.2-.6.1a6.2 6.2 0 0 1-3.1-2.7c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.5l-.9-2c-.2-.5-.4-.5-.6-.5h-.7z",
  // phone in a bubble (Viber)
  vb: "M12 2C6.9 2 3.5 4.6 3.5 10c0 3 1 5 2.8 6.3V21l3.3-2.6c.8.1 1.6.2 2.4.2 5.1 0 8.5-2.6 8.5-8.6S17.1 2 12 2zm-2.6 4.7c.3 0 .5.1.6.4l.8 1.6c.1.3.1.5-.1.7l-.5.6c.6 1.3 1.6 2.3 2.9 2.9l.6-.5c.2-.2.5-.2.7-.1l1.6.8c.3.1.4.4.4.6-.1 1-1 1.9-2 1.8-3.4-.4-6-3-6.4-6.4-.1-1 .8-1.9 1.4-2.4z",
  // map pin (Moldova.travel listing)
  mt: "M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 4.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6z",
};

export function Ico({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="ico" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
      <path d={PATHS[name]} fillRule="evenodd" />
    </svg>
  );
}
