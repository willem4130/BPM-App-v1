2:I[9107,[],"ClientPageRoot"]
3:I[9458,["624","static/chunks/app/test-audio/page-5fc93579089abfa0.js"],"default",1]
4:I[4707,[],""]
5:I[6423,[],""]
6:I[3355,["185","static/chunks/app/layout-58efe02de6136332.js"],"default"]
7:T7db,
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js')
                    .then(function(registration) {
                      console.log('SW registered: ', registration);
                      
                      // Check for updates
                      registration.addEventListener('updatefound', function() {
                        const newWorker = registration.installing;
                        if (newWorker) {
                          newWorker.addEventListener('statechange', function() {
                            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                              // Show update notification
                              if (confirm('New version available! Reload to update?')) {
                                newWorker.postMessage({ type: 'SKIP_WAITING' });
                                window.location.reload();
                              }
                            }
                          });
                        }
                      });
                    })
                    .catch(function(registrationError) {
                      console.log('SW registration failed: ', registrationError);
                    });
                });
                
                // Handle offline/online status
                function updateOnlineStatus() {
                  const indicator = document.getElementById('offline-indicator');
                  if (navigator.onLine) {
                    indicator?.classList.add('hidden');
                  } else {
                    indicator?.classList.remove('hidden');
                  }
                }
                
                window.addEventListener('online', updateOnlineStatus);
                window.addEventListener('offline', updateOnlineStatus);
                updateOnlineStatus();
              }
            0:["Kz7I0X8LTKDIlEpsPFmUu",[[["",{"children":["test-audio",{"children":["__PAGE__",{}]}]},"$undefined","$undefined",true],["",{"children":["test-audio",{"children":["__PAGE__",{},[["$L1",["$","$L2",null,{"props":{"params":{},"searchParams":{}},"Component":"$3"}],null],null],null]},[null,["$","$L4",null,{"parallelRouterKey":"children","segmentPath":["children","test-audio","children"],"error":"$undefined","errorStyles":"$undefined","errorScripts":"$undefined","template":["$","$L5",null,{}],"templateStyles":"$undefined","templateScripts":"$undefined","notFound":"$undefined","notFoundStyles":"$undefined"}]],null]},[[[["$","link","0",{"rel":"stylesheet","href":"/_next/static/css/275ed64cc4367444.css","precedence":"next","crossOrigin":"$undefined"}]],["$","html",null,{"lang":"en","className":"h-full","children":[["$","head",null,{"children":[["$","meta",null,{"name":"mobile-web-app-capable","content":"yes"}],["$","meta",null,{"name":"apple-mobile-web-app-capable","content":"yes"}],["$","meta",null,{"name":"apple-mobile-web-app-status-bar-style","content":"black-translucent"}],["$","meta",null,{"name":"apple-mobile-web-app-title","content":"BPM App"}],["$","meta",null,{"name":"application-name","content":"BPM App"}],["$","meta",null,{"name":"msapplication-TileColor","content":"#1f2937"}],["$","meta",null,{"name":"msapplication-tap-highlight","content":"no"}],["$","link",null,{"rel":"manifest","href":"/manifest.json"}],["$","link",null,{"rel":"dns-prefetch","href":"//fonts.googleapis.com"}],["$","link",null,{"rel":"dns-prefetch","href":"//fonts.gstatic.com"}],["$","meta",null,{"httpEquiv":"X-Content-Type-Options","content":"nosniff"}],["$","meta",null,{"httpEquiv":"Referrer-Policy","content":"origin-when-cross-origin"}]]}],["$","body",null,{"className":"__className_e8ce0c h-full bg-gray-50 dark:bg-gray-900","children":[["$","div",null,{"className":"min-h-full","children":[["$","main",null,{"className":"relative","children":["$","$L4",null,{"parallelRouterKey":"children","segmentPath":["children"],"error":"$undefined","errorStyles":"$undefined","errorScripts":"$undefined","template":["$","$L5",null,{}],"templateStyles":"$undefined","templateScripts":"$undefined","notFound":[["$","title",null,{"children":"404: This page could not be found."}],["$","div",null,{"style":{"fontFamily":"system-ui,\"Segoe UI\",Roboto,Helvetica,Arial,sans-serif,\"Apple Color Emoji\",\"Segoe UI Emoji\"","height":"100vh","textAlign":"center","display":"flex","flexDirection":"column","alignItems":"center","justifyContent":"center"},"children":["$","div",null,{"children":[["$","style",null,{"dangerouslySetInnerHTML":{"__html":"body{color:#000;background:#fff;margin:0}.next-error-h1{border-right:1px solid rgba(0,0,0,.3)}@media (prefers-color-scheme:dark){body{color:#fff;background:#000}.next-error-h1{border-right:1px solid rgba(255,255,255,.3)}}"}}],["$","h1",null,{"className":"next-error-h1","style":{"display":"inline-block","margin":"0 20px 0 0","padding":"0 23px 0 0","fontSize":24,"fontWeight":500,"verticalAlign":"top","lineHeight":"49px"},"children":"404"}],["$","div",null,{"style":{"display":"inline-block"},"children":["$","h2",null,{"style":{"fontSize":14,"fontWeight":400,"lineHeight":"49px","margin":0},"children":"This page could not be found."}]}]]}]}]],"notFoundStyles":[]}]}],["$","$L6",null,{}],["$","div",null,{"id":"offline-indicator","className":"hidden fixed top-0 left-0 right-0 bg-yellow-500 text-black text-center py-2 z-50","children":["$","span",null,{"className":"text-sm font-medium","children":"You are offline. Some features may be limited."}]}]]}],["$","script",null,{"dangerouslySetInnerHTML":{"__html":"$7"}}]]}]]}]],null],null],["$L8",null]]]]
8:[["$","meta","0",{"name":"viewport","content":"width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover, user-scalable=no"}],["$","meta","1",{"name":"theme-color","media":"(prefers-color-scheme: light)","content":"#ffffff"}],["$","meta","2",{"name":"theme-color","media":"(prefers-color-scheme: dark)","content":"#1f2937"}],["$","meta","3",{"charSet":"utf-8"}],["$","title","4",{"children":"BPM Drummer App - Real-time Tempo Detection"}],["$","meta","5",{"name":"description","content":"Professional BPM detection and drum tempo tracking for musicians. Real-time audio processing with <50ms latency."}],["$","meta","6",{"name":"application-name","content":"BPM Drummer App"}],["$","meta","7",{"name":"author","content":"BPM App Team"}],["$","link","8",{"rel":"manifest","href":"/manifest.json","crossOrigin":"use-credentials"}],["$","meta","9",{"name":"generator","content":"Next.js"}],["$","meta","10",{"name":"keywords","content":"BPM,drummer,tempo,music,audio,detection,real-time"}],["$","meta","11",{"name":"referrer","content":"origin-when-cross-origin"}],["$","meta","12",{"name":"creator","content":"BPM App Team"}],["$","meta","13",{"name":"publisher","content":"BPM App Team"}],["$","meta","14",{"name":"robots","content":"index, follow"}],["$","meta","15",{"name":"googlebot","content":"index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1"}],["$","meta","16",{"name":"msapplication-TileColor","content":"#1f2937"}],["$","meta","17",{"name":"msapplication-config","content":"/browserconfig.xml"}],["$","link","18",{"rel":"canonical","href":"https://bpm-app.com/"}],["$","meta","19",{"name":"format-detection","content":"telephone=no, address=no, email=no"}],["$","meta","20",{"name":"apple-mobile-web-app-capable","content":"yes"}],["$","meta","21",{"name":"apple-mobile-web-app-title","content":"BPM App"}],["$","link","22",{"href":"/apple-touch-startup-image-768x1004.png","media":"(device-width: 768px) and (device-height: 1024px)","rel":"apple-touch-startup-image"}],["$","link","23",{"href":"/apple-touch-startup-image-1536x2008.png","media":"(device-width: 768px) and (device-height: 1024px) and (-webkit-device-pixel-ratio: 2)","rel":"apple-touch-startup-image"}],["$","meta","24",{"name":"apple-mobile-web-app-status-bar-style","content":"black-translucent"}],["$","meta","25",{"property":"og:title","content":"BPM Drummer App - Real-time Tempo Detection"}],["$","meta","26",{"property":"og:description","content":"Professional BPM detection and drum tempo tracking for musicians. Real-time audio processing with <50ms latency."}],["$","meta","27",{"property":"og:url","content":"https://bpm-app.com/"}],["$","meta","28",{"property":"og:site_name","content":"BPM Drummer App"}],["$","meta","29",{"property":"og:locale","content":"en_US"}],["$","meta","30",{"property":"og:image","content":"https://bpm-app.com/og-image.png"}],["$","meta","31",{"property":"og:image:width","content":"1200"}],["$","meta","32",{"property":"og:image:height","content":"630"}],["$","meta","33",{"property":"og:image:alt","content":"BPM Drummer App Interface"}],["$","meta","34",{"property":"og:type","content":"website"}],["$","meta","35",{"name":"twitter:card","content":"summary_large_image"}],["$","meta","36",{"name":"twitter:creator","content":"@bpmapp"}],["$","meta","37",{"name":"twitter:title","content":"BPM Drummer App - Real-time Tempo Detection"}],["$","meta","38",{"name":"twitter:description","content":"Professional BPM detection and drum tempo tracking for musicians."}],["$","meta","39",{"name":"twitter:image","content":"https://bpm-app.com/twitter-image.png"}],["$","link","40",{"rel":"icon","href":"/icon-192x192.png","sizes":"192x192","type":"image/png"}],["$","link","41",{"rel":"icon","href":"/icon-512x512.png","sizes":"512x512","type":"image/png"}],["$","link","42",{"rel":"apple-touch-icon","href":"/icon-192x192.png","sizes":"192x192","type":"image/png"}],["$","link","43",{"rel":"mask-icon","href":"/safari-pinned-tab.svg","color":"#1f2937"}],["$","meta","44",{"name":"next-size-adjust"}]]
1:null
