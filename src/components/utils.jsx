export const Icon = ({ icon: I, size = 20, ...props }) => (
  <I size={size} strokeWidth={1.7} {...props} />
);
export const prettyDate = (d) =>
  new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
  });
export const hours = (m) => `${Math.floor(m / 60)}h ${m % 60}m`;
