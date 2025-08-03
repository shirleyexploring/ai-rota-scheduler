export default function Input(props) {
  return (
    <input
      className="border rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
      {...props}
    />
  );
}