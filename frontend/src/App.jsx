import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth.jsx";
import Layout from "./components/Layout.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import Datasets from "./pages/Datasets.jsx";
import DatasetDetail from "./pages/DatasetDetail.jsx";
import Predict from "./pages/Predict.jsx";
import Model from "./pages/Model.jsx";

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="center muted">Loading...</p>;
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Datasets />} />
        <Route path="datasets/:id" element={<DatasetDetail />} />
        <Route path="predict" element={<Predict />} />
        <Route path="model" element={<Model />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
