import AppProviders from "./app/AppProviders";
import AppRoutes from "./routes/index.jsx";

export default function App() {
  return (
    <AppProviders>
      <AppRoutes />
    </AppProviders>
  );
}
