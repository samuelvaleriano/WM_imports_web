import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import HomePage from '../pages/HomePage/HomePage.jsx';
import CreatePage from '../pages/CreatePage/CreatePage.jsx';
import ProductDetailsPage from '../pages/ProductDetailsPage/ProductDetailsPage.jsx';
import ErrorPage from '../pages/ErrorPage/ErrorPage.jsx';
import CatalogPage from '../pages/CatalogPage/CatalogPage.jsx';
import { Login } from '../pages/Login/Login.jsx';
import ResetPasswordPage from '../pages/ResetPassword/ResetPasswordPage.jsx';
import { Register } from '../pages/Register/Register.jsx';
import AdminDashboard from '../pages/AdminDashboard/AdminDashboard.jsx';
import BannerEditor from '../pages/BannerEditor/BannerEditor.jsx';
import OrdersPage from '../pages/Orders/OrdersPage.jsx';
import OrderDetailsPage from '../pages/Orders/OrderDetailsPage.jsx';
import RevenuePage from '../pages/Revenue/RevenuePage.jsx';
import CheckoutPage, { CheckoutSuccessPage } from '../pages/CheckoutPage/CheckoutPage.jsx';
import ProfilePage from '../pages/ProfilePage/ProfilePage.jsx';


import ProtectedRoute from '../components/ProtectedRoute/ProtectedRoute.jsx';

const router = createBrowserRouter([
  // =========================================================================
  // 1. ROTAS PÚBLICAS DA LOJA
  // =========================================================================
  {
    path: "/",
    element: <HomePage />,
    errorElement: <ErrorPage />,
  },
  {
    path: "/produto/:id",
    element: <ProductDetailsPage />,
    errorElement: <ErrorPage />,
  },
  
  // Rotas Dinâmicas de Catálogo
  {
    path: "/catalogo",
    element: <CatalogPage />,
  },
  {
    path: "/catalogo/:categoria", 
    element: <CatalogPage />,
  },
  {
    path: "/catalogo/:categoria/:subcategoria", 
    element: <CatalogPage />,
  },
  {
    path: "/catalogo/:categoria/:subcategoria/:time", 
    element: <CatalogPage />,
  },

  // Fluxo de Compra e Autenticação
  {
    path: "/carrinho",
    element: <HomePage />,
  },
  {
    path: "/login",
    element: <Login />, 
  },
  {
    path: "/reset-password",
    element: <ResetPasswordPage />,
  },
  {
    path: "/redefinir-senha",
    element: <ResetPasswordPage />,
  },
  {
    path: "/cadastro",
    element: <Register />, 
  },

  // =========================================================================
  // 2. ROTAS PROTEGIDAS DO CLIENTE (Exige estar logado)
  // =========================================================================
  {
    path: "/checkout",
    element: (
      <ProtectedRoute>
        <CheckoutPage />
      </ProtectedRoute>
    ),
  },
  {
    path: "/checkout/sucesso",
    element: (
      <ProtectedRoute>
        <CheckoutSuccessPage />
      </ProtectedRoute>
    ),
  },
  {
    path: "/perfil",
    element: (
      <ProtectedRoute>
        <ProfilePage />
      </ProtectedRoute>
    ),
  },

  // =========================================================================
  // 3. ROTAS ADMINISTRATIVAS (Exige estar logado e perfil 'admin')
  // =========================================================================
  {
    element: <ProtectedRoute allowedRoles={['admin', 'lojista']} />,
    errorElement: <ErrorPage />,
    children: [
      {
        path: "/admin",
        element: <AdminDashboard />,
      },
      {
        path: "/admin/produtos",
        element: <HomePage />,
      },
      {
        path: "/admin/produtos/novo",
        element: <CreatePage />,
      },
      {
        path: "/admin/produtos/editar/:id",
        element: <CreatePage />,
      },
      {
        path: "/admin/banner",
        element: <BannerEditor />,
      },
      {
        path: "/admin/pedidos",
        element: <OrdersPage />,
      },
      {
        path: "/admin/pedidos/:orderId",
        element: <OrderDetailsPage />,
      },
      {
        path: "/admin/faturamento",
        element: <RevenuePage />,
      },
    ],
  },

  // Rota de Erro 404
  {
    path: "*",
    element: <ErrorPage />,
  }
]);

export default function AppRoutes() {
  return <RouterProvider router={router} />;
}