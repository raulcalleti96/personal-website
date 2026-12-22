//import { useState, useEffect } from "react";
import { lazy, Suspense, useEffect } from "react";
import { anota } from "./lib/beacon";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ParallaxProvider } from "react-scroll-parallax";
import { I18nextProvider } from "react-i18next";
import i18n from "./i18n"; // Importar la configuración de idiomas
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import CookieBanner from "./components/CookieBanner";
import ScrollProgressBar from "./components/ScrollProgressBar";
import ProgressIndicator from "./components/ProgressIndicator";
import Home from "./sections/Home";
import About from "./sections/About";
import Projects from "./sections/Projects";
import Articles from "./sections/Articles";
import Contact from "./sections/Contact";
import Empire from "./sections/Empire";
import Radio from "./radio/Radio";
import ProtectedRoute from "./portal/ProtectedRoute";
import AppSelect from "./portal/pages/AppSelect";
import Focus from "./portal/pages/Focus";
const Security = lazy(() => import("./portal/security/Security"));
const EmpireTest = lazy(() => import("./portal/pages/EmpireTest"));
const LifeLayout = lazy(() => import("./portal/life/LifeLayout"));
const Life = lazy(() => import("./portal/life/Life"));
const LifeDetalle = lazy(() => import("./portal/life/Life").then((m) => ({ default: m.LifeDetalle })));

// One line in the security log for each page visited
function Registro() {
  const { pathname } = useLocation();
  useEffect(() => {
    anota("visita", pathname);
  }, [pathname]);
  return null;
}

function MainPage() {
  return (
    <>
      <ScrollProgressBar />
      <ProgressIndicator />
      <main>
        <section id="home">
          <Home />
        </section>
        <section id="about">
          <About />
        </section>
        <section id="projects">
          <Projects />
        </section>
        <section id="articles">
          <Articles />
        </section>
        <section id="contact">
          <Contact />
        </section>
      </main>
    </>
  );
}

function App() {
  /*const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");

  const PASSWORD = "Employer";

  useEffect(() => {
    document.body.style.overflow = isAuthenticated ? "auto" : "hidden";
  }, [isAuthenticated]);

  const handleAuth = () => {
    if (passwordInput === PASSWORD) {
      setIsAuthenticated(true);
    } else {
      alert("Incorrect password");
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50">
        <div className="bg-gray-800 p-6 rounded-lg shadow-lg text-white w-[90%] max-w-sm">
          <h2 className="text-xl mb-4 font-semibold">🔐 Private Access</h2>
          <input
            type="password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            placeholder="Enter the password"
            className="w-full p-3 rounded bg-gray-700 text-white mb-4 outline-none"
          />
          <button
            onClick={handleAuth}
            className="w-full bg-blue-500 hover:bg-blue-600 py-2 rounded font-bold transition"
          >
            Enter
          </button>
        </div>
      </div>
    );
  }*/

  return (
    <I18nextProvider i18n={i18n}>
      <ParallaxProvider>
        <div className="App min-h-screen text-luxury-white">
          <Registro />
          <Routes>
            <Route
              path="/"
              element={
                <>
                  <Navbar />
                  <MainPage />
                  <Footer />
                  <CookieBanner />
                </>
              }
            />
            {/* The album page lives inside Empire; the old public URLs only lead to the login. */}
            <Route path="/radio" element={<Navigate to="/clients/radio" replace />} />
            <Route path="/navidudu" element={<Navigate to="/clients/radio" replace />} />
            <Route path="/clients" element={<Empire />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/clients/select" element={<AppSelect />} />
              <Route path="/clients/focus" element={<Focus />} />
              <Route path="/clients/radio" element={<Radio />} />
              <Route path="/clients/security/:id?" element={<Suspense fallback={null}><Security /></Suspense>} />
              <Route
                path="/clients/test"
                element={
                  <Suspense fallback={null}>
                    <EmpireTest />
                  </Suspense>
                }
              />
              <Route
                element={
                  <Suspense fallback={null}>
                    <LifeLayout />
                  </Suspense>
                }
              >
                <Route path="/clients/life" element={<Suspense fallback={null}><Life /></Suspense>} />
                <Route path="/clients/life/:seccion" element={<Suspense fallback={null}><LifeDetalle /></Suspense>} />
              </Route>
              {/* The old Empire-Gestión pages were replaced by Empire_Life. */}
              <Route path="/clients/home" element={<Navigate to="/clients/life" replace />} />
              <Route path="/clients/tasks" element={<Navigate to="/clients/life" replace />} />
              <Route path="/clients/habits" element={<Navigate to="/clients/life/habitos" replace />} />
              <Route path="/clients/finances/*" element={<Navigate to="/clients/life/dinero" replace />} />
              <Route path="/clients/calendar" element={<Navigate to="/clients/life/calendario" replace />} />
              <Route path="/clients/brain" element={<Navigate to="/clients/life" replace />} />
              <Route path="/clients/diario" element={<Navigate to="/clients/life" replace />} />
            </Route>
          </Routes>
        </div>
      </ParallaxProvider>
    </I18nextProvider>
  );
}

export default App;