import { AuthScreen } from "./components/AuthScreen";
import { GroupDashboard } from "./components/GroupDashboard";
import { useAuth } from "./context/AuthContext";

export function App() {
  const { user, isRestoring, logout } = useAuth();

  if (isRestoring) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <p className="text-sm font-medium text-slate-500 animate-pulse">
          Restoring your NestScore session...
        </p>
      </main>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="mx-auto max-w-6xl flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              NestScore
            </p>
            <h1 className="text-lg font-bold text-slate-900">Flat-Hunting Workspace</h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 p-6">
        <GroupDashboard />
      </main>
    </div>
  );
}