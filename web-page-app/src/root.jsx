import { Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router'
import './index.css'

export function Layout({ children }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <link rel="icon" type="image/svg+xml" href="/logo.svg" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="color-scheme" content="light only" />
        <meta name="theme-color" content="#f2f2f2" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Sen:wght@400;700&family=Inter:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        {/* Marks the document as scripted before first paint, which is what
            arms the scroll-reveal start state. Keeping it inline and synchronous
            avoids a flash of already-visible content on fast connections. */}
        <script
          dangerouslySetInnerHTML={{
            __html: "document.documentElement.classList.add('js')",
          }}
        />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
        {/* Yandex Metrika */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function (m, e, t, r, i, k, a) {
                m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments) }
                m[i].l = 1 * new Date()
                for (var j = 0; j < document.scripts.length; j++) {
                  if (document.scripts[j].src === r) { return }
                }
                ;(k = e.createElement(t)), (a = e.getElementsByTagName(t)[0]), (k.async = 1), (k.src = r), a.parentNode.insertBefore(k, a)
              })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js?id=108741101', 'ym')

              ym(108741101, 'init', {
                ssr: true,
                webvisor: true,
                clickmap: true,
                ecommerce: 'dataLayer',
                referrer: document.referrer,
                url: location.href,
                accurateTrackBounce: true,
                trackLinks: true,
              })
            `,
          }}
        />
        <noscript>
          <div>
            <img
              src="https://mc.yandex.ru/watch/108741101"
              style={{ position: 'absolute', left: '-9999px' }}
              alt=""
            />
          </div>
        </noscript>
        <script async src="https://www.googletagmanager.com/gtag/js?id=G-2N4KSCDHF1"></script>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-2N4KSCDHF1');
            `,
          }}
        />
      </body>
    </html>
  )
}

export default function Root() {
  return <Outlet />
}
