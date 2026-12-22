import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Newspaper,
  PenLine,
  Images,
  Mail,
  LogIn,
  LogOut,
  MoreHorizontal,
  BookOpen,
  Info,
  Clapperboard,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { auth } from '../firebase';

const LOGIN_TO_CONTRIBUTE_MSG = 'Please log in to contribute.';

const mobileMenu = [
  { label: 'Home', to: '/', Icon: Home },
  { label: 'Write', to: '/create-post', Icon: PenLine },
  { label: 'Gallery', to: '/gallery', Icon: Images },
  { label: 'Contact', to: '/contact', Icon: Mail },
];

const moreLinks = [
  { label: 'News', to: '/news', Icon: Newspaper },
  { label: 'Blog', to: '/blog', Icon: BookOpen },
  { label: 'Media', to: '/media', Icon: Clapperboard },
  { label: 'About', to: '/about', Icon: Info },
  // { label: 'Contact', to: '/contact', Icon: Mail },
];

export default function Footer() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  const confirmLogout = () => {
    if (window.confirm('Are you sure you want to log out?')) {
      auth.signOut();
      setMoreOpen(false);
    }
  };

  const moreActive =
    moreLinks.some(
      ({ to }) =>
        to !== '/contact' &&
        (location.pathname === to || location.pathname.startsWith(`${to}/`))
    ) || location.pathname === '/login';

  return (
    <>
      {moreOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="lg:hidden fixed inset-0 z-40 bg-black/20"
          onClick={() => setMoreOpen(false)}
        />
      )}

      {/* Mobile bottom dock — newspaper / magazine icons */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-paper/95 backdrop-blur-lg border-t border-ink/15 z-50 pb-safe">
        <div className="flex justify-between items-start px-1 sm:px-3 py-1.5">
          {mobileMenu.map((item) => {
            const isWrite = item.to === '/create-post';
            const { Icon } = item;
            const linkClass = ({ isActive }) => `
                flex flex-col items-center gap-0.5 py-2 transition-all duration-200 flex-1 min-w-0
                ${isActive ? 'text-accent scale-105' : 'text-muted hover:text-green-300'}
              `;

            if (isWrite && !user) {
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => {
                    window.alert(LOGIN_TO_CONTRIBUTE_MSG);
                    navigate('/login');
                  }}
                  className="flex flex-col items-center gap-0.5 py-2 transition-all duration-200 flex-1 min-w-0 text-muted hover:text-green-300 w-full"
                >
                  <Icon size={20} strokeWidth={1.75} aria-hidden />
                  <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-tighter whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            }

            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={linkClass}
                onClick={() => setMoreOpen(false)}
              >
                <Icon size={20} strokeWidth={1.75} aria-hidden />
                <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-tighter whitespace-nowrap">
                  {item.label}
                </span>
              </NavLink>
            );
          })}

          <div className="relative flex-1 flex flex-col items-center min-w-0">
            {moreOpen && (
              <div className="absolute bottom-full right-1 mb-2 w-44 rounded-xl border border-ink/15 bg-paper shadow-lg overflow-hidden">
                {moreLinks.map(({ label, to, Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-semibold ${
                        isActive ? 'text-accent bg-ink/5' : 'text-ink hover:text-green-700'
                      }`
                    }
                  >
                    <Icon size={16} strokeWidth={1.75} aria-hidden />
                    {label}
                  </NavLink>
                ))}
                <div className="border-t border-ink/10">
                  {user ? (
                    <button
                      type="button"
                      onClick={confirmLogout}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
                    >
                      <LogOut size={16} strokeWidth={1.75} aria-hidden />
                      Logout
                    </button>
                  ) : (
                    <NavLink
                      to="/login"
                      onClick={() => setMoreOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-semibold ${
                          isActive ? 'text-accent bg-ink/5' : 'text-ink hover:text-green-700'
                        }`
                      }
                    >
                      <LogIn size={16} strokeWidth={1.75} aria-hidden />
                      Login
                    </NavLink>
                  )}
                </div>
              </div>
            )}
            <button
              type="button"
              aria-expanded={moreOpen}
              aria-label="More"
              onClick={() => setMoreOpen((open) => !open)}
              className={`flex flex-col items-center gap-0.5 py-2 transition-all duration-200 w-full ${
                moreOpen || moreActive ? 'text-accent scale-105' : 'text-muted hover:text-green-300'
              }`}
            >
              <MoreHorizontal size={20} strokeWidth={1.75} aria-hidden />
              <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-tighter whitespace-nowrap">
                More
              </span>
            </button>
          </div>
        </div>
      </nav>

      {/* Desktop footer */}
      <footer className="bg-[#1a1a1a] text-white pt-16 pb-10 hidden lg:block">
        <div className="max-w-7xl mx-auto px-10">
          <div className="grid grid-cols-4 gap-12">
            <div className="col-span-1">
              <Link to="/" className="flex items-center gap-2 mb-5">
                <span className="w-8 h-8 bg-green-500 flex items-center justify-center text-white font-bold text-sm">
                  N
                </span>
                <span className="text-2xl font-bold tracking-tight font-serif">
                  Nipipaak
                </span>
              </Link>
              <p className="text-sm text-white/60">A site for pilsin momno.</p>
            </div>
            <div className="col-span-3 flex justify-end gap-20">
              <div className="flex flex-col gap-3">
                <p className="text-xs font-bold uppercase text-white/30 tracking-widest">
                  Explore
                </p>
                <Link
                  to="/blog"
                  className="text-sm hover:text-green-300 transition-colors"
                >
                  Blog
                </Link>
                <Link
                  to="/news"
                  className="text-sm hover:text-green-300 transition-colors"
                >
                  News
                </Link>
              </div>
              <div className="flex flex-col gap-3">
                <p className="text-xs font-bold uppercase text-white/30 tracking-widest">
                  Company
                </p>
                <Link
                  to="/about"
                  className="text-sm hover:text-green-300 transition-colors"
                >
                  About
                </Link>
                <Link
                  to="/contact"
                  className="text-sm hover:text-green-300 transition-colors"
                >
                  Contact
                </Link>
                {user ? (
                  <button
                    type="button"
                    onClick={confirmLogout}
                    className="text-sm text-left text-red-300/90 hover:text-red-200 transition-colors"
                  >
                    Log out
                  </button>
                ) : (
                  <Link
                    to="/login"
                    className="text-sm hover:text-green-300 transition-colors"
                  >
                    Log in
                  </Link>
                )}
              </div>
            </div>
          </div>
          <div className="mt-14 pt-6 border-t border-white/10 flex justify-between items-center text-xs font-mono text-white/30">
            <p>© {new Date().getFullYear()} Nipipaak Magazine.</p>
            <div className="flex gap-6">
              <a href="#" className="hover:text-green-300 transition-colors">
                Twitter
              </a>
              <a href="#" className="hover:text-green-300 transition-colors">
                Instagram
              </a>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
