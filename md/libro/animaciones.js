// Animaciones propias del libro (se carga con [web] scripts de libro.toml).
// En una página:   <div class="animacion" data-animacion="toro"></div>
// tras dibujar markdeep, cada uno se convierte en un lienzo con su animación y sus controles (reproducir/pausa y un
// deslizador para recorrerla a mano). Cada animación se registra en ANIMACIONES[nombre] = function (div) {...}.
// Sin librerías: Canvas 2D. Si el lector prefiere movimiento reducido (prefers-reduced-motion), empiezan en pausa.
(function () {
    'use strict';
    var ANIMACIONES = {};
    window.animacionesLibro = ANIMACIONES;
    var QUIETO = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ------------------------------------------------------------------------------------------------------------------
    // Armazón común: lienzo nítido (devicePixelRatio), barra de controles y bucle de animación que solo corre cuando la
    // figura está a la vista.
    //   o.alto       alto del lienzo en px CSS
    //   o.duracion   segundos de un ciclo completo (el deslizador va de 0 a 1)
    //   o.dibujar(ctx, ancho, alto, t, dt)   pinta el fotograma del instante t ∈ [0, 1]
    //   o.rotulo(t)  texto que acompaña al deslizador
    //   o.arrastrar(dx, dy)  (opcional) qué hacer al arrastrar con el ratón
    function armazon(div, o) {
        div.innerHTML = '';
        var lienzo = document.createElement('canvas');
        lienzo.className = 'animacion-lienzo';
        lienzo.style.height = o.alto + 'px';
        var barra = document.createElement('div');
        barra.className = 'animacion-barra';
        var boton = document.createElement('button');
        boton.type = 'button';
        var deslizador = document.createElement('input');
        deslizador.type = 'range'; deslizador.min = 0; deslizador.max = 1000; deslizador.value = 0;
        deslizador.setAttribute('aria-label', 'Avance de la animación');
        var rotulo = document.createElement('span');
        rotulo.className = 'animacion-rotulo';
        barra.appendChild(boton); barra.appendChild(deslizador); barra.appendChild(rotulo);
        div.appendChild(lienzo); div.appendChild(barra);

        var ctx = lienzo.getContext('2d');
        var t = 0, enMarcha = !QUIETO, visible = true, antes = null, ancho = 0, alto = 0;
        function medir() {
            var r = window.devicePixelRatio || 1;
            ancho = lienzo.clientWidth; alto = o.alto;
            lienzo.width = Math.round(ancho * r); lienzo.height = Math.round(alto * r);
            ctx.setTransform(r, 0, 0, r, 0, 0);
        }
        function pintar(dt) {
            if (lienzo.clientWidth !== ancho) { medir(); }
            ctx.clearRect(0, 0, ancho, alto);
            o.dibujar(ctx, ancho, alto, t, dt);
            deslizador.value = Math.round(t * 1000);
            rotulo.textContent = o.rotulo ? o.rotulo(t) : '';
            boton.textContent = enMarcha ? '❚❚' : '▶';
            boton.title = enMarcha ? 'Pausa' : 'Reproducir';
        }
        function paso(ahora) {
            var dt = antes === null ? 0 : Math.min(0.1, (ahora - antes) / 1000);
            antes = ahora;
            if (enMarcha) { t = (t + dt / o.duracion) % 1; }
            if (visible) { pintar(enMarcha ? dt : 0); }
            requestAnimationFrame(paso);
        }
        boton.addEventListener('click', function () { enMarcha = !enMarcha; pintar(0); });
        deslizador.addEventListener('input', function () { enMarcha = false; t = deslizador.value / 1000; pintar(0); });
        if (o.arrastrar) {
            var x0 = null, y0 = null;
            lienzo.style.cursor = 'grab';
            lienzo.addEventListener('pointerdown', function (e) {
                x0 = e.clientX; y0 = e.clientY; lienzo.setPointerCapture(e.pointerId); lienzo.style.cursor = 'grabbing';
            });
            lienzo.addEventListener('pointermove', function (e) {
                if (x0 === null) { return; }
                o.arrastrar(e.clientX - x0, e.clientY - y0); x0 = e.clientX; y0 = e.clientY;
                if (!enMarcha) { pintar(0); }
            });
            var soltar = function () { x0 = null; lienzo.style.cursor = 'grab'; };
            lienzo.addEventListener('pointerup', soltar); lienzo.addEventListener('pointercancel', soltar);
        }
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(lienzo);
        }
        medir(); pintar(0);
        requestAnimationFrame(paso);
    }

    // ------------------------------------------------------------------------------------------------------------------
    // TORO: el mundo de NetLogo (un tablero de patches, más ancho que alto en pantalla) se enrolla en un cilindro
    // horizontal al identificar sus bordes superior e inferior, y el cilindro se cierra en un toro al identificar también
    // el izquierdo y el derecho. Dos tortugas lo recorren, como en el texto: la azul en vertical (cruza el borde superior
    // y aparece por el inferior) y la roja en horizontal.
    ANIMACIONES.toro = function (div) {
        var NX = 10, NY = 24;            // patches del mundo: NX en la dirección que se enrolla primero, NY en la otra
        var SUB = 2;                     // subdivisiones de cada patch para que la superficie se vea curva
        var W = 1, H = NY / NX;          // tamaño del mundo (ancho 1)
        var COLOR_A = [88, 150, 166], COLOR_B = [157, 180, 214], DORSO = [126, 205, 170];
        var escalaSuave = null;          // la escala se ajusta a la figura en cada fotograma, sin saltos
        var giro = -Math.PI / 2 + 0.35, inclinacion = 1.0;          // orientación de la cámara (se cambia arrastrando)
        var tortugas = [
            {color: '#1d4ed8', u: 0.25, v: 0.62, du: 0.16, dv: 0, rastro: []},            // azul: cruza arriba/abajo
            {color: '#d62828', u: 0.5, v: 0.30, du: 0, dv: 0.16 / (H / W), rastro: []}    // roja: cruza izquierda/derecha
        ];

        // Fase del plegado según t ∈ [0, 1]: plano (quieto), enrollar, cilindro (quieto), cerrar, toro (quieto),
        // y vuelta atrás, para que el ciclo sea continuo.
        function fases(t) {
            var tramos = [[0.08, 0, 0], [0.17, 0, 1], [0.06, 1, 1], [0.17, 1, 2], [0.12, 2, 2],
                          [0.12, 2, 1], [0.04, 1, 1], [0.12, 1, 0], [0.12, 0, 0]];
            var a = 0;
            for (var i = 0; i < tramos.length; i++) {
                var d = tramos[i][0];
                if (t <= a + d || i === tramos.length - 1) {
                    var x = Math.min(1, Math.max(0, (t - a) / d));
                    x = x * x * (3 - 2 * x);                  // suavizado
                    return tramos[i][1] + (tramos[i][2] - tramos[i][1]) * x;
                }
                a += d;
            }
            return 0;
        }

        // Posición en 3D del punto (u, v) del mundo (u, v ∈ [0, 1]) para el plegado s ∈ [0, 2]:
        // primero se curva u con curvatura k1 (cilindro de eje v); después se curva el eje v con curvatura k2 (toro).
        function punto(u, v, s) {
            var s1 = Math.min(1, s), s2 = Math.max(0, s - 1);
            var x = (u - 0.5) * W, y = (v - 0.5) * H;
            var k1 = 2 * Math.PI * s1 / W, a = k1 * x;
            var xc = k1 < 1e-6 ? x : Math.sin(a) / k1;
            var zc = k1 < 1e-6 ? 0 : -(1 - Math.cos(a)) / k1;        // se enrolla hacia abajo: el tablero queda fuera
            var k2 = 2 * Math.PI * s2 / H, b = k2 * y;
            var ay = k2 < 1e-6 ? y : Math.sin(b) / k2;
            var az = k2 < 1e-6 ? 0 : (1 - Math.cos(b)) / k2;
            // el eje se curva hacia arriba (lejos del tubo, para que el agujero del toro sea grande); su normal gira con él
            var ny = -Math.sin(b), nz = Math.cos(b);
            return [xc, ay + zc * ny, az + zc * nz];
        }

        function proyectar(p, cx, cy, escala) {
            var cg = Math.cos(giro), sg = Math.sin(giro), ci = Math.cos(inclinacion), si = Math.sin(inclinacion);
            var x = p[0] * cg - p[1] * sg, y = p[0] * sg + p[1] * cg, z = p[2];   // giro alrededor del eje vertical
            var y2 = y * ci - z * si, z2 = y * si + z * ci;                         // inclinación
            var f = 3.2 / (3.2 + y2 * 0.6);                                          // algo de perspectiva
            return [cx + x * escala * f, cy - z2 * escala * f, y2];
        }

        function mezcla(c, luz) {
            return 'rgb(' + Math.round(c[0] * luz) + ',' + Math.round(c[1] * luz) + ',' + Math.round(c[2] * luz) + ')';
        }

        armazon(div, {
            alto: 330,
            duracion: 16,
            rotulo: function (t) {
                var s = fases(t);
                return s < 0.02 ? 'El mundo plano' : s < 0.98 ? 'Arriba ≡ abajo…' :
                       s < 1.02 ? 'Un cilindro horizontal' : s < 1.98 ? 'Izquierda ≡ derecha…' : 'Un toro';
            },
            arrastrar: function (dx, dy) {
                giro += dx * 0.01;
                inclinacion = Math.max(0.1, Math.min(1.5, inclinacion - dy * 0.01));
            },
            dibujar: function (ctx, ancho, alto, t, dt) {
                var s = fases(t);
                var cx = ancho / 2, cy = alto / 2, escala = 1;
                // centrar la figura: el centro de la caja que ocupa en este fotograma
                var mx = [1e9, 1e9, 1e9], Mx = [-1e9, -1e9, -1e9];
                for (var i = 0; i <= 4; i++) {
                    for (var j = 0; j <= 4; j++) {
                        var q = punto(i / 4, j / 4, s);
                        for (var k = 0; k < 3; k++) { mx[k] = Math.min(mx[k], q[k]); Mx[k] = Math.max(Mx[k], q[k]); }
                    }
                }
                var c0 = [(mx[0] + Mx[0]) / 2, (mx[1] + Mx[1]) / 2, (mx[2] + Mx[2]) / 2];
                // escala que hace caber la figura (con margen): su caja en pantalla a escala 1
                var px = [1e9, -1e9], py = [1e9, -1e9];
                for (i = 0; i <= 8; i++) {
                    for (j = 0; j <= 8; j++) {
                        var p1 = punto(i / 8, j / 8, s);
                        var q1 = proyectar([p1[0] - c0[0], p1[1] - c0[1], p1[2] - c0[2]], 0, 0, 1);
                        px[0] = Math.min(px[0], q1[0]); px[1] = Math.max(px[1], q1[0]);
                        py[0] = Math.min(py[0], q1[1]); py[1] = Math.max(py[1], q1[1]);
                    }
                }
                var objetivo = Math.min(0.86 * ancho / (px[1] - px[0] + 1e-9), 0.86 * alto / (py[1] - py[0] + 1e-9));
                escalaSuave = (escalaSuave === null || dt === 0) ? objetivo : escalaSuave + (objetivo - escalaSuave) * Math.min(1, dt * 6);
                escala = escalaSuave;
                cy = alto / 2 - (py[0] + py[1]) / 2 * escala;
                cx = ancho / 2 - (px[0] + px[1]) / 2 * escala;
                var P = function (u, v, alzar) {
                    var p = punto(u, v, s);
                    if (alzar) {                       // las tortugas, un poco por encima de la superficie
                        var e = 0.002, pu = punto(u + e, v, s), pv = punto(u, v + e, s);
                        var a = [pu[0] - p[0], pu[1] - p[1], pu[2] - p[2]], b = [pv[0] - p[0], pv[1] - p[1], pv[2] - p[2]];
                        var n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
                        var l = Math.hypot(n[0], n[1], n[2]) || 1;
                        p = [p[0] + n[0] / l * alzar, p[1] + n[1] / l * alzar, p[2] + n[2] / l * alzar];
                    }
                    return proyectar([p[0] - c0[0], p[1] - c0[1], p[2] - c0[2]], cx, cy, escala);
                };

                // la malla: cada trozo de patch es un cuadrilátero con su profundidad, su color y su luz
                var piezas = [], MU = NX * SUB, MV = NY * SUB;
                var malla = [];
                for (i = 0; i <= MU; i++) {
                    malla.push([]);
                    for (j = 0; j <= MV; j++) { malla[i].push(P(i / MU, j / MV)); }
                }
                for (i = 0; i < MU; i++) {
                    for (j = 0; j < MV; j++) {
                        var a = malla[i][j], b = malla[i + 1][j], c = malla[i + 1][j + 1], d = malla[i][j + 1];
                        // normal en pantalla: su signo dice si vemos la cara de arriba o el dorso
                        var nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
                        var area = Math.abs(nz) / (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(d[0] - a[0], d[1] - a[1]) + 1e-9);
                        var patch = (Math.floor(i / SUB) + Math.floor(j / SUB)) % 2 === 0 ? COLOR_A : COLOR_B;
                        var color = nz < 0 ? patch : DORSO;
                        piezas.push({z: (a[2] + b[2] + c[2] + d[2]) / 4, pts: [a, b, c, d],
                                     color: mezcla(color, 0.62 + 0.38 * area)});
                    }
                }
                // las tortugas y su rastro (se mueven por el mundo con las identificaciones de bordes del toro)
                tortugas.forEach(function (tt) {
                    tt.u = (tt.u + tt.du * dt + 1) % 1; tt.v = (tt.v + tt.dv * dt + 1) % 1;
                    if (dt > 0) { tt.rastro.push([tt.u, tt.v]); if (tt.rastro.length > 70) { tt.rastro.shift(); } }
                    for (var r = 1; r < tt.rastro.length; r++) {
                        var p0 = tt.rastro[r - 1], p1 = tt.rastro[r];
                        if (Math.abs(p0[0] - p1[0]) > 0.5 || Math.abs(p0[1] - p1[1]) > 0.5) { continue; }  // salto de borde
                        var A = P(p0[0], p0[1], 0.004), B = P(p1[0], p1[1], 0.004);
                        piezas.push({z: (A[2] + B[2]) / 2 - 0.001, linea: [A, B], color: tt.color, alfa: r / tt.rastro.length});
                    }
                    var T = P(tt.u, tt.v, 0.008);
                    piezas.push({z: T[2] - 0.002, tortuga: T, color: tt.color});
                });
                // pintor: de lo más lejano a lo más cercano
                piezas.sort(function (p, q) { return q.z - p.z; });
                ctx.lineJoin = 'round';
                piezas.forEach(function (p) {
                    if (p.pts) {
                        ctx.beginPath();
                        ctx.moveTo(p.pts[0][0], p.pts[0][1]);
                        for (var m = 1; m < 4; m++) { ctx.lineTo(p.pts[m][0], p.pts[m][1]); }
                        ctx.closePath();
                        ctx.fillStyle = p.color; ctx.strokeStyle = p.color; ctx.lineWidth = 0.6;
                        ctx.fill(); ctx.stroke();
                    } else if (p.linea) {
                        ctx.globalAlpha = 0.25 + 0.75 * p.alfa;
                        ctx.beginPath(); ctx.moveTo(p.linea[0][0], p.linea[0][1]); ctx.lineTo(p.linea[1][0], p.linea[1][1]);
                        ctx.strokeStyle = p.color; ctx.lineWidth = 2.5; ctx.stroke();
                        ctx.globalAlpha = 1;
                    } else {
                        ctx.beginPath(); ctx.arc(p.tortuga[0], p.tortuga[1], 5, 0, 2 * Math.PI);
                        ctx.fillStyle = p.color; ctx.fill();
                        ctx.strokeStyle = 'white'; ctx.lineWidth = 1.5; ctx.stroke();
                    }
                });
            }
        });
    };

    // ------------------------------------------------------------------------------------------------------------------
    // Cámara común de las animaciones 3D: gira el mundo alrededor del eje vertical (z) y lo inclina; devuelve la posición
    // en pantalla y la profundidad (mayor = más lejos), con algo de perspectiva.
    // (perspectiva: cuánto encoge lo lejano; 0.6 por omisión, pensada para objetos de tamaño 1; 0 = sin perspectiva)
    function camara(giro, inclinacion, perspectiva) {
        var cg = Math.cos(giro), sg = Math.sin(giro), ci = Math.cos(inclinacion), si = Math.sin(inclinacion);
        var k = perspectiva === undefined ? 0.6 : perspectiva;
        return function (p, cx, cy, escala) {
            var x = p[0] * cg - p[1] * sg, y = p[0] * sg + p[1] * cg, z = p[2];
            var y2 = y * ci - z * si, z2 = y * si + z * ci;
            var f = 4 / (4 + y2 * k);
            return [cx + x * escala * f, cy - z2 * escala * f, y2];
        };
    }
    // giro de un punto alrededor de un eje de coordenadas (0 = x, 1 = y, 2 = z), en radianes, regla de la mano derecha
    function rotar(p, eje, a) {
        var c = Math.cos(a), s = Math.sin(a), x = p[0], y = p[1], z = p[2];
        if (eje === 0) { return [x, y * c - z * s, y * s + z * c]; }
        if (eje === 1) { return [x * c + z * s, y, -x * s + z * c]; }
        return [x * c - y * s, x * s + y * c, z];
    }
    function rgb(c, luz) {
        return 'rgb(' + Math.round(Math.min(255, c[0] * luz)) + ',' + Math.round(Math.min(255, c[1] * luz)) + ',' +
               Math.round(Math.min(255, c[2] * luz)) + ')';
    }

    // ------------------------------------------------------------------------------------------------------------------
    // AVIÓN: los tres giros de una tortuga en NetLogo 3D, con sus nombres de la navegación aérea: alabeo (roll, en rojo),
    // cabeceo (pitch, en amarillo) y guiñada (heading, en magenta), uno tras otro. El avión mira hacia +x, con el ala
    // izquierda hacia +y y el techo hacia +z.
    ANIMACIONES.avion = function (div) {
        var giroCam = -0.45, inclCam = 0.5;
        // la pieza: polígonos con su color (el fuselaje, un tubo de sección variable; alas, estabilizadores y deriva)
        var GRIS = [196, 201, 209], ALA = [178, 186, 198];
        var piezas = [];
        var perfil = [[-1.05, 0.03], [-0.85, 0.07], [-0.4, 0.12], [0.3, 0.13], [0.75, 0.11], [0.98, 0.06], [1.08, 0.0]];
        var LADOS = 10;
        for (var i = 0; i < perfil.length - 1; i++) {
            for (var k = 0; k < LADOS; k++) {
                var a0 = 2 * Math.PI * k / LADOS, a1 = 2 * Math.PI * (k + 1) / LADOS;
                var x0 = perfil[i][0], r0 = perfil[i][1], x1 = perfil[i + 1][0], r1 = perfil[i + 1][1];
                piezas.push({color: GRIS, pts: [[x0, r0 * Math.cos(a0), r0 * Math.sin(a0)],
                                               [x1, r1 * Math.cos(a0), r1 * Math.sin(a0)],
                                               [x1, r1 * Math.cos(a1), r1 * Math.sin(a1)],
                                               [x0, r0 * Math.cos(a1), r0 * Math.sin(a1)]]});
            }
        }
        [1, -1].forEach(function (lado) {
            piezas.push({color: ALA, pts: [[0.32, 0.1 * lado, -0.02], [-0.12, 0.1 * lado, -0.02],
                                          [-0.3, 1.15 * lado, 0.05], [-0.1, 1.15 * lado, 0.05]]});
            piezas.push({color: ALA, pts: [[-0.72, 0.05 * lado, 0.02], [-0.98, 0.05 * lado, 0.02],
                                          [-1.04, 0.42 * lado, 0.04], [-0.92, 0.42 * lado, 0.04]]});
        });
        piezas.push({color: ALA, pts: [[-0.62, 0, 0.08], [-1.0, 0, 0.06], [-1.08, 0, 0.42], [-0.92, 0, 0.42]]});

        // cada giro: su eje, su color, su nombre y los comandos que lo dan en un sentido (ángulo creciente) y en el otro
        var GIROS = [
            {eje: 0, color: [214, 40, 40], nombre: 'Alabeo (roll)', mas: 'roll-right', menos: 'roll-left',
             centro: [1.35, 0, 0], radio: 0.32},
            {eje: 1, color: [226, 180, 0], nombre: 'Cabeceo (pitch)', mas: 'tilt-down', menos: 'tilt-up',
             centro: [0, 1.5, 0], radio: 0.32},
            {eje: 2, color: [200, 40, 190], nombre: 'Guiñada (heading)', mas: 'left', menos: 'right',
             centro: [0, 0, -0.5], radio: 0.55}
        ];
        var AMPLITUD = 35 * Math.PI / 180;
        // en qué giro estamos y con qué ángulo: cada giro ocupa un tercio del ciclo y va a un lado y al otro
        function estado(t) {
            var g = Math.min(2, Math.floor(t * 3)), u = t * 3 - g;
            var v = Math.max(0, Math.min(1, (u - 0.05) / 0.9));
            return {giro: g, angulo: AMPLITUD * Math.sin(2 * Math.PI * v), sentido: Math.cos(2 * Math.PI * v), quieto: v <= 0 || v >= 1};
        }
        // un punto del arco que rodea el eje del giro (fijo en el espacio)
        function puntoArco(G, a) {
            var c = G.centro, r = G.radio, e = G.eje;
            var q = e === 0 ? [0, r * Math.cos(a), r * Math.sin(a)] : e === 1 ? [r * Math.sin(a), 0, r * Math.cos(a)]
                            : [r * Math.cos(a), r * Math.sin(a), 0];
            return [c[0] + q[0], c[1] + q[1], c[2] + q[2]];
        }

        armazon(div, {
            alto: 340,
            duracion: 15,
            rotulo: function (t) {
                var e = estado(t), G = GIROS[e.giro];
                return G.nombre + (e.quieto ? '' : ' · ' + (e.sentido >= 0 ? G.mas : G.menos));
            },
            arrastrar: function (dx, dy) {
                giroCam += dx * 0.01;
                inclCam = Math.max(0.2, Math.min(1.55, inclCam - dy * 0.01));
            },
            dibujar: function (ctx, ancho, alto, t) {
                var e = estado(t), G = GIROS[e.giro];
                var proy = camara(giroCam, inclCam);
                var escala = Math.min(ancho / 3.8, alto / 2.6), cx = ancho / 2, cy = alto / 2;
                var L = [0.35, -0.45, 0.82];
                var lista = [];
                piezas.forEach(function (pz) {
                    var pts = pz.pts.map(function (p) { return rotar(p, G.eje, e.angulo); });
                    var a = pts[0], b = pts[1], c = pts[2];
                    var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
                    var n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
                    var l = Math.hypot(n[0], n[1], n[2]) || 1;
                    var luz = 0.55 + 0.5 * Math.abs((n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / l);
                    var pr = pts.map(function (p) { return proy(p, cx, cy, escala); });
                    var z = 0; pr.forEach(function (q) { z += q[2]; });
                    lista.push({z: z / pr.length, pts: pr, color: rgb(pz.color, luz)});
                });
                // los arcos de los tres giros (el del giro actual, más grueso y con la flecha en el sentido del
                // movimiento) y el eje del giro actual
                GIROS.forEach(function (H, h) {
                    var activo = h === e.giro, N = 40, desde = -0.25 * Math.PI, hasta = 1.35 * Math.PI;
                    for (var j = 0; j < N; j++) {
                        var p0 = proy(puntoArco(H, desde + (hasta - desde) * j / N), cx, cy, escala);
                        var p1 = proy(puntoArco(H, desde + (hasta - desde) * (j + 1) / N), cx, cy, escala);
                        lista.push({z: (p0[2] + p1[2]) / 2, linea: [p0, p1], color: rgb(H.color, 1), ancho: activo ? 6 : 3,
                                    alfa: activo ? 1 : 0.22});
                    }
                    if (activo) {
                        var adelante = e.quieto || e.sentido >= 0;
                        var fin = adelante ? hasta : desde, previo = adelante ? hasta - 0.25 : desde + 0.25;
                        var q0 = proy(puntoArco(H, previo), cx, cy, escala), q1 = proy(puntoArco(H, fin), cx, cy, escala);
                        lista.push({z: q1[2] - 0.01, flecha: [q0, q1], color: rgb(H.color, 1)});
                        var ext0 = [0, 0, 0], ext1 = [0, 0, 0];
                        ext0[H.eje] = -1.7; ext1[H.eje] = 1.7;
                        lista.push({z: 99, eje: [proy(ext0, cx, cy, escala), proy(ext1, cx, cy, escala)], color: rgb(H.color, 0.85)});
                    }
                });
                lista.sort(function (p, q) { return q.z - p.z; });
                ctx.lineCap = 'round'; ctx.lineJoin = 'round';
                lista.forEach(function (p) {
                    if (p.eje) {
                        ctx.setLineDash([6, 6]); ctx.globalAlpha = 0.6; ctx.lineWidth = 1.5; ctx.strokeStyle = p.color;
                        ctx.beginPath(); ctx.moveTo(p.eje[0][0], p.eje[0][1]); ctx.lineTo(p.eje[1][0], p.eje[1][1]); ctx.stroke();
                        ctx.setLineDash([]); ctx.globalAlpha = 1;
                    } else if (p.pts) {
                        ctx.beginPath(); ctx.moveTo(p.pts[0][0], p.pts[0][1]);
                        for (var m = 1; m < p.pts.length; m++) { ctx.lineTo(p.pts[m][0], p.pts[m][1]); }
                        ctx.closePath(); ctx.fillStyle = p.color; ctx.strokeStyle = p.color; ctx.lineWidth = 0.8;
                        ctx.fill(); ctx.stroke();
                    } else if (p.linea) {
                        ctx.globalAlpha = p.alfa; ctx.lineWidth = p.ancho; ctx.strokeStyle = p.color;
                        ctx.beginPath(); ctx.moveTo(p.linea[0][0], p.linea[0][1]); ctx.lineTo(p.linea[1][0], p.linea[1][1]);
                        ctx.stroke(); ctx.globalAlpha = 1;
                    } else if (p.flecha) {
                        var A = p.flecha[0], B = p.flecha[1], ang = Math.atan2(B[1] - A[1], B[0] - A[0]), r = 15;
                        ctx.beginPath(); ctx.moveTo(B[0] + Math.cos(ang) * 6, B[1] + Math.sin(ang) * 6);
                        ctx.lineTo(B[0] + Math.cos(ang + 2.5) * r, B[1] + Math.sin(ang + 2.5) * r);
                        ctx.lineTo(B[0] + Math.cos(ang - 2.5) * r, B[1] + Math.sin(ang - 2.5) * r);
                        ctx.closePath(); ctx.fillStyle = p.color; ctx.fill();
                    }
                });
            }
        });
    };

    // ------------------------------------------------------------------------------------------------------------------
    // TORTUGA: una tortuga de NetLogo dibuja paso a paso lo que hace una orden del capítulo «Una sola tortuga». Los
    // procedimientos de abajo son los del texto, traducidos línea a línea (fd, rt, lt, pd, pu, repeat, while, recursión).
    // En la página, justo antes de la figura que anima:
    //   <div class="animacion" data-animacion="tortuga" data-orden="poli-con-rep 10 144 10" data-sobre-imagen></div>
    // (data-rumbo: rumbo inicial de la tortuga, 0 = hacia arriba; data-alto: alto del lienzo; data-ancho: su ancho)
    function Tortuga() {
        this.x = 0; this.y = 0; this.rumbo = 0; this.pluma = false; this.pasos = [];
    }
    Tortuga.prototype.fd = function (d) {
        var r = this.rumbo * Math.PI / 180, x1 = this.x + d * Math.sin(r), y1 = this.y + d * Math.cos(r);
        this.pasos.push({x0: this.x, y0: this.y, x1: x1, y1: y1, pluma: this.pluma, rumbo: this.rumbo});
        this.x = x1; this.y = y1;
    };
    Tortuga.prototype.bk = function (d) { this.fd(-d); };
    Tortuga.prototype.rt = function (a) { this.rumbo = (this.rumbo + a) % 360; };
    Tortuga.prototype.lt = function (a) { this.rt(-a); };
    Tortuga.prototype.pd = function () { this.pluma = true; };
    Tortuga.prototype.pu = function () { this.pluma = false; };
    function repetir(n, f) { for (var i = 0; i < n; i++) { f(); } }

    var PROCEDIMIENTOS = {
        'poligono': function (T, numLados, longitud) {
            T.pd(); repetir(numLados, function () { T.fd(longitud); T.rt(360 / numLados); }); T.pu();
        },
        'circunferencia': function (T, radio) { PROCEDIMIENTOS.poligono(T, 360, 2 * Math.PI * radio / 360); },
        'arco-i': function (T, radio, grados) {
            T.pd(); repetir(grados, function () { T.fd(2 * Math.PI * radio / 360); T.lt(1); }); T.pu();
        },
        'arco-d': function (T, radio, grados) {
            T.pd(); repetir(grados, function () { T.fd(2 * Math.PI * radio / 360); T.rt(1); }); T.pu();
        },
        'rayo': function (T, radio) {
            repetir(2, function () { PROCEDIMIENTOS['arco-i'](T, radio, 90); PROCEDIMIENTOS['arco-d'](T, radio, 90); });
        },
        'sol': function (T, tam) { repetir(9, function () { PROCEDIMIENTOS.rayo(T, tam); T.rt(160); }); },
        'poli-con-rep': function (T, longitud, angulo, repeticiones) {
            T.pd(); repetir(repeticiones, function () { T.fd(longitud); T.rt(angulo); }); T.pu();
        },
        'poli2-con-rep': function (T, longitud, angulo, repeticiones) {
            T.pd();
            repetir(repeticiones, function () { T.fd(longitud); T.rt(angulo); T.fd(longitud); T.rt(2 * angulo); });
            T.pu();
        },
        'espiro': function (T, longitud, angulo, maxx, repeticiones) {
            T.pd(); repetir(repeticiones, function () { PROCEDIMIENTOS.subespiro(T, longitud, angulo, maxx); }); T.pu();
        },
        'subespiro': function (T, longitud, angulo, maxx) {
            var cont = 1;
            repetir(maxx, function () { T.fd(longitud * cont); T.rt(angulo); cont = cont + 1; });
        },
        'poliarc': function (T, longitud, inferior, superior, repeticiones) {
            T.pd();
            repetir(repeticiones, function () {
                PROCEDIMIENTOS.esp(T, longitud, inferior, superior, 1);
                PROCEDIMIENTOS.esp(T, longitud, superior, inferior, -1);
            });
            T.pu();
        },
        'esp': function (T, longitud, contador, final, inc) {
            while (contador !== final) { T.fd(longitud); T.lt(contador); contador = contador + inc; }
        },
        'koch': function (T, a, d) {
            T.pd();
            if (d === 1) { T.fd(a); T.lt(60); T.fd(a); T.rt(120); T.fd(a); T.lt(60); T.fd(a); }
            else {
                PROCEDIMIENTOS.koch(T, a / 3, d - 1); T.lt(60); PROCEDIMIENTOS.koch(T, a / 3, d - 1); T.rt(120);
                PROCEDIMIENTOS.koch(T, a / 3, d - 1); T.lt(60); PROCEDIMIENTOS.koch(T, a / 3, d - 1);
            }
        }
    };

    ANIMACIONES.tortuga = function (div) {
        var orden = (div.getAttribute('data-orden') || '').trim();
        var trozos = orden.split(/\s+/), nombre = trozos[0].toLowerCase();
        var args = trozos.slice(1).map(Number);
        var proc = PROCEDIMIENTOS[nombre];
        if (!proc) { div.textContent = 'Procedimiento desconocido: ' + nombre; return; }
        var T = new Tortuga();
        T.rumbo = Number(div.getAttribute('data-rumbo') || 0);
        proc.apply(null, [T].concat(args));
        var pasos = T.pasos, N = pasos.length;
        var x0 = 0, x1 = 0, y0 = 0, y1 = 0;            // la caja del dibujo, para que quepa
        pasos.forEach(function (p) {
            x0 = Math.min(x0, p.x0, p.x1); x1 = Math.max(x1, p.x0, p.x1);
            y0 = Math.min(y0, p.y0, p.y1); y1 = Math.max(y1, p.y0, p.y1);
        });
        var DIBUJO = 0.85;                               // parte del ciclo que dura el dibujo (el resto, terminado)
        armazon(div, {
            alto: Number(div.getAttribute('data-alto') || 280),
            duracion: Math.max(5, Math.min(16, N * 0.06)) / DIBUJO,
            rotulo: function (t) {
                var k = Math.min(N, Math.floor(Math.min(1, t / DIBUJO) * N));
                return orden + '  (' + k + '/' + N + ')';
            },
            dibujar: function (ctx, ancho, alto, t) {
                var hecho = Math.min(1, t / DIBUJO) * N, k = Math.floor(hecho), f = hecho - k;
                var margen = 22, w = Math.max(x1 - x0, 1e-9), h = Math.max(y1 - y0, 1e-9);
                var esc = Math.min((ancho - 2 * margen) / w, (alto - 2 * margen) / h);
                var ox = ancho / 2 - (x0 + x1) / 2 * esc, oy = alto / 2 + (y0 + y1) / 2 * esc;
                var X = function (x) { return ox + x * esc; }, Y = function (y) { return oy - y * esc; };
                ctx.lineWidth = 1.4; ctx.strokeStyle = '#222'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
                ctx.beginPath();
                for (var i = 0; i < Math.min(k + 1, N); i++) {
                    var p = pasos[i], g = i < k ? 1 : f;
                    if (!p.pluma) { continue; }
                    ctx.moveTo(X(p.x0), Y(p.y0));
                    ctx.lineTo(X(p.x0 + (p.x1 - p.x0) * g), Y(p.y0 + (p.y1 - p.y0) * g));
                }
                ctx.stroke();
                // la tortuga (la forma «default» de NetLogo, una punta de flecha), donde va y hacia donde mira
                var tx, ty, tr;
                if (k >= N) { tx = T.x; ty = T.y; tr = T.rumbo; }
                else { var q = pasos[k]; tx = q.x0 + (q.x1 - q.x0) * f; ty = q.y0 + (q.y1 - q.y0) * f; tr = q.rumbo; }
                var s = 9;
                ctx.save(); ctx.translate(X(tx), Y(ty)); ctx.rotate(tr * Math.PI / 180);
                ctx.beginPath(); ctx.moveTo(0, -s * 1.2); ctx.lineTo(-s * 0.9, s * 0.8); ctx.lineTo(0, s * 0.45);
                ctx.lineTo(s * 0.9, s * 0.8); ctx.closePath();
                ctx.fillStyle = '#2a9d8f'; ctx.fill(); ctx.strokeStyle = '#1b6b61'; ctx.lineWidth = 1; ctx.stroke();
                ctx.restore();
            }
        });
    };

    // ------------------------------------------------------------------------------------------------------------------
    // Una animación con data-sobre-imagen ocupa el sitio de la primera imagen que la sigue en la página (dentro de su
    // figura, que conserva su leyenda y su número): sin JavaScript, se sigue viendo la imagen fija.
    function colocar(div) {
        if (!div.hasAttribute('data-sobre-imagen')) { return; }
        var imgs = document.querySelectorAll('img');
        for (var i = 0; i < imgs.length; i++) {
            if (div.compareDocumentPosition(imgs[i]) & Node.DOCUMENT_POSITION_FOLLOWING) {
                div.style.width = div.getAttribute('data-ancho') || '100%';
                var fila = div.hasAttribute('data-ancho');          // con ancho propio, puede compartir fila
                div.style.maxWidth = '100%'; div.style.margin = fila ? '0 1%' : '0 auto';
                div.style.display = fila ? 'inline-block' : 'block'; div.style.verticalAlign = 'top';
                // markdeep envuelve la imagen en un enlace a su fichero: se sustituye el enlace entero (si no, cada clic
                // en la animación abriría además la imagen)
                var sitio = imgs[i].parentNode.tagName === 'A' ? imgs[i].parentNode : imgs[i];
                sitio.parentNode.replaceChild(div, sitio);
                return;
            }
        }
    }

    // ------------------------------------------------------------------------------------------------------------------
    // Números al azar con semilla (para que una animación con azar sea siempre la misma y el deslizador la recorra)
    function azar(semilla) {
        var s = semilla >>> 0 || 1;
        return function () {                                // mulberry32
            s = (s + 0x6D2B79F5) >>> 0;
            var t = s;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function flecha2d(ctx, A, B, color, r) {
        var ang = Math.atan2(B[1] - A[1], B[0] - A[0]);
        ctx.beginPath(); ctx.moveTo(B[0], B[1]);
        ctx.lineTo(B[0] - Math.cos(ang - 0.4) * r, B[1] - Math.sin(ang - 0.4) * r);
        ctx.lineTo(B[0] - Math.cos(ang + 0.4) * r, B[1] - Math.sin(ang + 0.4) * r);
        ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    }

    // ------------------------------------------------------------------------------------------------------------------
    // EJES: el sistema de coordenadas de NetLogo 3D, como la figura del texto (x a la derecha en rojo, y hacia arriba en
    // verde, z hacia el observador en azul), con un punto que va del origen a (5, 3, 7) recorriendo sus coordenadas.
    // Las coordenadas del libro (x, y, z) se pasan a las de la cámara (x, -z, y): la cámara tiene su vertical en la 3ª.
    ANIMACIONES.ejes = function (div) {
        var giroCam = -0.25, inclCam = 0.75, arrastrado = false;
        var C = function (x, y, z) { return [x - 3, -(z - 4.5), y - 3.2]; };
        var ROJO = 'rgb(200,30,30)', VERDE = 'rgb(30,140,40)', AZUL = 'rgb(30,70,200)';
        var DESTINO = [5, 3, 7];
        // el camino del punto: primero x, luego z, luego y (como el dibujo del texto)
        function posicion(u) {
            var a = Math.min(1, u * 3), b = Math.max(0, Math.min(1, u * 3 - 1)), c = Math.max(0, Math.min(1, u * 3 - 2));
            return [DESTINO[0] * a, DESTINO[1] * c, DESTINO[2] * b];
        }
        armazon(div, {
            alto: 320, duracion: 14,
            rotulo: function (t) {
                var p = posicion(Math.min(1, t / 0.7));
                return 'setxyz ' + p.map(function (v) { return v.toFixed(1).replace('.0', ''); }).join(' ');
            },
            arrastrar: function (dx, dy) {
                arrastrado = true; giroCam += dx * 0.01;
                inclCam = Math.max(-0.2, Math.min(1.4, inclCam - dy * 0.01));
            },
            dibujar: function (ctx, ancho, alto, t) {
                var g = arrastrado ? giroCam : giroCam + 0.22 * Math.sin(2 * Math.PI * t);
                var proy = camara(g, inclCam, 0.05), esc = Math.min(ancho / 18, alto / 16), cx = ancho / 2, cy = alto / 2;
                var P = function (x, y, z) { return proy(C(x, y, z), cx, cy, esc); };
                var linea = function (a, b, color, grosor, discontinua) {
                    ctx.setLineDash(discontinua ? [5, 4] : []); ctx.strokeStyle = color; ctx.lineWidth = grosor;
                    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
                };
                var texto = function (p, s, color, tam) {
                    ctx.fillStyle = color; ctx.font = 'italic ' + tam + 'px serif'; ctx.textAlign = 'center';
                    ctx.fillText(s, p[0], p[1] + tam / 3);
                };
                var i;
                for (i = 0; i <= 8; i++) { linea(P(i, 0, 0), P(i, 0, 9), 'rgb(225,225,225)', 1); }
                for (i = 0; i <= 9; i++) { linea(P(0, 0, i), P(8, 0, i), 'rgb(225,225,225)', 1); }
                [[P(8.6, 0, 0), ROJO, 'x', P(9.3, 0, 0)], [P(0, 7.4, 0), VERDE, 'y', P(0, 8.1, 0)],
                 [P(0, 0, 11), AZUL, 'z', P(0, 0, 11.8)]].forEach(function (e) {
                    var o = P(0, 0, 0);
                    linea(o, e[0], e[1], 2); flecha2d(ctx, o, e[0], e[1], 11); texto(e[3], e[2], e[1], 17);
                });
                texto([P(0, 0, 0)[0] - 18, P(0, 0, 0)[1] + 4], '(0,0,0)', '#666', 11);
                var p = posicion(Math.min(1, t / 0.7));
                // el camino recorrido (discontinuo) y el punto
                var a = P(0, 0, 0), b = P(p[0], 0, 0);
                linea(a, b, '#555', 1.3, true);
                if (p[2] > 0) { linea(b, P(5, 0, p[2]), '#555', 1.3, true); }
                if (p[1] > 0) { linea(P(5, 0, 7), P(5, p[1], 7), '#555', 1.3, true); }
                var q = P(p[0], p[1], p[2]);
                ctx.beginPath(); ctx.arc(q[0], q[1], 5.5, 0, 2 * Math.PI); ctx.fillStyle = '#111'; ctx.fill();
                if (t >= 0.7) { texto([q[0] + 34, q[1] - 10], '(5, 3, 7)', '#111', 14); }
            }
        });
    };

    // ------------------------------------------------------------------------------------------------------------------
    // ESFERA: tortugas esféricas del texto de NetLogo 3D sobre una esfera semitransparente. Una tortuga esférica tiene su
    // posición p (en la esfera de radio R) y su rumbo h (tangente a la esfera); «avanza» la lleva por un círculo máximo,
    // que es lo que consigue el procedimiento del texto avanzando poco a poco y cabeceando hacia abajo.
    //   data-modo="koch"  cada tortuga ejecuta el «koch 3 lado» del texto (con giros de 75 y 150 grados)
    //   data-modo="paseo" cada tortuga repite «avanza» y un giro al azar
    function TortugaEsferica(R, aleatorio) {
        // una posición y un rumbo al azar (como «set pitch random 360  right random 360»)
        var u = aleatorio() * 2 - 1, f = aleatorio() * 2 * Math.PI, s = Math.sqrt(1 - u * u);
        this.R = R; this.p = [R * s * Math.cos(f), R * s * Math.sin(f), R * u];
        var a = Math.abs(u) < 0.9 ? [0, 0, 1] : [1, 0, 0], n = this.normal();
        var h = cruz(n, a), l = Math.hypot(h[0], h[1], h[2]);
        this.h = [h[0] / l, h[1] / l, h[2] / l];
        this.rt(aleatorio() * 360);
        this.trazo = [this.p.slice()];
    }
    function cruz(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    TortugaEsferica.prototype.normal = function () { return [this.p[0] / this.R, this.p[1] / this.R, this.p[2] / this.R]; };
    TortugaEsferica.prototype.avanza = function (d) {
        var pasos = Math.max(1, Math.ceil(Math.abs(d) / (this.R * 0.04))), th = d / this.R / pasos;
        for (var k = 0; k < pasos; k++) {
            var n = this.normal(), c = Math.cos(th), s = Math.sin(th);
            var p = [this.p[0] * c + this.h[0] * this.R * s, this.p[1] * c + this.h[1] * this.R * s, this.p[2] * c + this.h[2] * this.R * s];
            this.h = [this.h[0] * c - n[0] * s, this.h[1] * c - n[1] * s, this.h[2] * c - n[2] * s];
            this.p = p; this.trazo.push(p.slice());
        }
    };
    // girar a la derecha (vista desde fuera de la esfera): el rumbo gira alrededor de la normal, en sentido horario
    TortugaEsferica.prototype.rt = function (a) {
        var n = this.normal(), r = -a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), b = cruz(n, this.h);
        this.h = [this.h[0] * c + b[0] * s, this.h[1] * c + b[1] * s, this.h[2] * c + b[2] * s];
    };
    TortugaEsferica.prototype.lt = function (a) { this.rt(-a); };

    ANIMACIONES.esfera = function (div) {
        var modo = div.getAttribute('data-modo') || 'koch';
        var R = 10, giroCam = 0.3, inclCam = 0.35, arrastrado = false;
        var aleatorio = azar(modo === 'koch' ? 7 : 11);
        var COLORES = modo === 'koch' ? ['#c0392b', '#2457a6', '#555', '#7fb0e0'] : ['#2a9d8f', '#e76f51', '#264653', '#e9c46a'];
        var tortugas = [], orden;
        if (modo === 'koch') {
            orden = 'koch 3 18';
            var koch = function (T, nivel, lado) {                  // el procedimiento del texto
                if (nivel === 0) { T.avanza(lado); }
                else {
                    koch(T, nivel - 1, lado / 3); T.lt(75);
                    koch(T, nivel - 1, lado / 3); T.rt(150);
                    koch(T, nivel - 1, lado / 3); T.lt(75);
                    koch(T, nivel - 1, lado / 3);
                }
            };
            for (var i = 0; i < 3; i++) { var T = new TortugaEsferica(R, aleatorio); koch(T, 3, 18); tortugas.push(T); }
        } else {
            orden = 'repeat 40 [ avanza 2  rt random 90 - 45 ]';
            for (var j = 0; j < 3; j++) {
                var U = new TortugaEsferica(R, aleatorio);
                for (var k = 0; k < 40; k++) { U.avanza(2); U.rt(Math.floor(aleatorio() * 90) - 45); }
                tortugas.push(U);
            }
        }
        var N = Math.max.apply(null, tortugas.map(function (T) { return T.trazo.length; }));
        var DIBUJO = 0.8;
        armazon(div, {
            alto: 330, duracion: 18,
            rotulo: function (t) { return orden + '  (' + Math.round(Math.min(1, t / DIBUJO) * 100) + ' %)'; },
            arrastrar: function (dx, dy) {
                arrastrado = true; giroCam += dx * 0.01;
                inclCam = Math.max(-1.4, Math.min(1.4, inclCam - dy * 0.01));
            },
            dibujar: function (ctx, ancho, alto, t) {
                var g = arrastrado ? giroCam : giroCam + 2 * Math.PI * t * 0.25;   // la esfera gira despacio
                var proy = camara(g, inclCam, 0), esc = Math.min(ancho, alto) * 0.42 / R, cx = ancho / 2, cy = alto / 2;
                var hasta = Math.floor(Math.min(1, t / DIBUJO) * (N - 1)) + 1;
                // los trazos se dibujan en dos pasadas: los de detrás (tenues) antes de la esfera, los de delante después
                function trazos(delante) {
                    tortugas.forEach(function (T, n) {
                        ctx.strokeStyle = COLORES[n % COLORES.length]; ctx.lineWidth = delante ? 2 : 1.2;
                        ctx.globalAlpha = delante ? 1 : 0.3; ctx.beginPath();
                        var m = Math.min(hasta, T.trazo.length), antes = null;
                        for (var i = 0; i < m; i++) {
                            var q = proy(T.trazo[i], cx, cy, esc), vale = delante ? q[2] <= 0 : q[2] > 0;
                            if (vale && antes) { ctx.moveTo(antes[0], antes[1]); ctx.lineTo(q[0], q[1]); }
                            antes = vale ? q : null;
                        }
                        ctx.stroke(); ctx.globalAlpha = 1;
                        if (delante && m > 0) {                         // la tortuga, en la punta de su trazo
                            var q2 = proy(T.trazo[m - 1], cx, cy, esc);
                            if (q2[2] <= 0) {
                                ctx.beginPath(); ctx.arc(q2[0], q2[1], 4.5, 0, 2 * Math.PI);
                                ctx.fillStyle = COLORES[n % COLORES.length]; ctx.fill();
                                ctx.strokeStyle = 'white'; ctx.lineWidth = 1.2; ctx.stroke();
                            }
                        }
                    });
                }
                trazos(false);
                var radio = R * esc, gr = ctx.createRadialGradient(cx - radio * 0.35, cy - radio * 0.35, radio * 0.1, cx, cy, radio);
                gr.addColorStop(0, 'rgba(250,250,250,0.78)'); gr.addColorStop(1, 'rgba(185,190,198,0.78)');
                ctx.beginPath(); ctx.arc(cx, cy, radio, 0, 2 * Math.PI); ctx.fillStyle = gr; ctx.fill();
                ctx.strokeStyle = 'rgba(120,120,120,0.5)'; ctx.lineWidth = 1; ctx.stroke();
                trazos(true);
            }
        });
    };

    // ------------------------------------------------------------------------------------------------------------------
    // MODELOS: la interfaz viva de un modelo del libro (botones, deslizadores, monitores y una gráfica, a la izquierda;
    // el mundo, a la derecha). Cada modelo de MODELOS traduce línea a línea el código del texto sobre un mundo mínimo
    // de patches y tortugas (abajo). En la página, justo antes de la figura con la captura de su interfaz:
    //   <div class="animacion" data-animacion="modelo" data-modelo="fuego" data-sobre-imagen></div>
    var COLORES_NL = {black: '#000', white: '#fff', green: 'rgb(89,176,60)', brown: 'rgb(157,110,72)',
                      red: 'rgb(215,50,41)', blue: 'rgb(52,93,169)', gray: 'rgb(141,141,141)'};
    function barajar(a) {
        for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
        return a;
    }
    function random(n) { return Math.floor(Math.random() * n); }       // el «random n» de NetLogo (0 si n = 0)

    // Un mundo cuadrado de patches, de min a max en x y en y; con «envuelve», sus bordes se identifican (un toro)
    function Mundo(min, max, envuelve) {
        this.min = min; this.n = max - min + 1; this.envuelve = envuelve;
        this.pcolor = []; for (var i = 0; i < this.n * this.n; i++) { this.pcolor.push('black'); }
        this.tortugas = []; this.ticks = 0;
    }
    Mundo.prototype.patch = function (px, py) {
        var n = this.n, x = px - this.min, y = py - this.min;
        if (this.envuelve) { x = ((x % n) + n) % n; y = ((y % n) + n) % n; }
        else if (x < 0 || y < 0 || x >= n || y >= n) { return -1; }
        return y * n + x;
    };
    Mundo.prototype.px = function (i) { return i % this.n + this.min; };
    Mundo.prototype.py = function (i) { return Math.floor(i / this.n) + this.min; };
    Mundo.prototype.patches = function () { var l = []; for (var i = 0; i < this.n * this.n; i++) { l.push(i); } return l; };
    Mundo.prototype.vecinos = function (i, cuantos) {           // neighbors4 (4) o neighbors (8)
        var d = cuantos === 4 ? [[1, 0], [-1, 0], [0, 1], [0, -1]]
                              : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
        var x = this.px(i), y = this.py(i), l = [];
        for (var k = 0; k < d.length; k++) { var j = this.patch(x + d[k][0], y + d[k][1]); if (j >= 0) { l.push(j); } }
        return l;
    };
    Mundo.prototype.distancia = function (a, b) {               // entre dos tortugas, con los bordes identificados
        var dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
        if (this.envuelve) { dx = Math.min(dx, this.n - dx); dy = Math.min(dy, this.n - dy); }
        return Math.hypot(dx, dy);
    };
    Mundo.prototype.crt = function (num, iniciar) {
        for (var k = 0; k < num; k++) {
            var t = {who: this.tortugas.length, x: 0, y: 0, color: 'gray', size: 1, label: ''};
            this.tortugas.push(t); if (iniciar) { iniciar(t); }
        }
    };
    Mundo.prototype.alAzar = function (t) {                     // setxy random-pxcor random-pycor
        t.x = this.min + random(this.n); t.y = this.min + random(this.n);
    };
    Mundo.prototype.mueveAVecino = function (t) {               // move-to one-of neighbors
        var v = this.vecinos(this.patch(t.x, t.y), 8), j = v[random(v.length)];
        t.x = this.px(j); t.y = this.py(j);
    };
    Mundo.prototype.cuenta = function (color) {
        var c = 0; for (var i = 0; i < this.pcolor.length; i++) { if (this.pcolor[i] === color) { c++; } } return c;
    };

    var MODELOS = {
        // Propagación de fuego por un terreno: 101 × 101 patches, sin bordes identificados
        fuego: {
            mundo: function () { return new Mundo(-50, 50, false); },
            controles: [
                {tipo: 'deslizador', variable: '%-seco', min: 1, max: 100, paso: 1, valor: 65},
                {tipo: 'boton', texto: 'prepara-terreno', accion: 'prepara-terreno'},
                {tipo: 'boton', texto: 'propaga', accion: 'propaga', bucle: true},
                {tipo: 'monitor', texto: '% Madera Seca Quemada',
                 valor: function (m) { return (m.cuenta('black') / (m.n * m.n) * 100).toFixed(2); }}
            ],
            'prepara-terreno': function (m, g) {
                m.patches().forEach(function (i) { m.pcolor[i] = g['%-seco'] < random(100) ? 'green' : 'brown'; });
                m.pcolor[m.patch(0, 0)] = 'red';
            },
            // una vuelta del «while» de propaga; devuelve false cuando ya no quedan patches ardiendo
            propaga: function (m) {
                var ardiendo = m.patches().filter(function (i) { return m.pcolor[i] === 'red'; });
                if (ardiendo.length === 0) { return false; }
                barajar(ardiendo).forEach(function (i) {
                    m.vecinos(i, 4).forEach(function (j) { if (m.pcolor[j] === 'brown') { m.pcolor[j] = 'red'; } });
                    m.pcolor[i] = 'black';
                });
                return true;
            },
            inicio: 'prepara-terreno'
        },

        // Propagación de mensajes entre individuos
        rumor: {
            mundo: function () { return new Mundo(-16, 16, true); },
            controles: [
                {tipo: 'deslizador', variable: 'Poblacion', min: 1, max: 100, paso: 1, valor: 100},
                {tipo: 'boton', texto: 'prepara-mundo', accion: 'prepara-mundo'},
                {tipo: 'boton', texto: 'propaga', accion: 'propaga', siempre: true},
                {tipo: 'grafica', texto: 'Nº de portadores del mensaje',
                 valor: function (m) { return m.tortugas.filter(function (t) { return t.color === 'red'; }).length; }}
            ],
            'prepara-mundo': function (m, g) {
                m.crt(g.Poblacion, function (t) { t.forma = 'persona'; t.color = 'blue'; m.alAzar(t); });
                m.tortugas[random(m.tortugas.length)].color = 'red';
            },
            propaga: function (m) {
                if (!m.tortugas.some(function (t) { return t.color === 'blue'; })) { return false; }
                barajar(m.tortugas.slice()).forEach(function (t) { m.mueveAVecino(t); });
                barajar(m.tortugas.filter(function (t) { return t.color === 'red'; })).forEach(function (t) {
                    m.tortugas.forEach(function (o) {
                        if (o !== t && o.x === t.x && o.y === t.y && o.color === 'blue') { o.color = 'red'; }
                    });
                });
                m.ticks++;
                return true;
            },
            inicio: 'prepara-mundo'
        },

        // El juego de la vida (mundo finito pero no limitado)
        vida: {
            mundo: function () { return new Mundo(-30, 30, true); },
            controles: [
                {tipo: 'deslizador', variable: 'densidad-inicial', min: 0, max: 100, paso: 1, valor: 21, unidades: '%'},
                {tipo: 'boton', texto: 'setup', accion: 'setup'},
                {tipo: 'boton', texto: 'go', accion: 'go', siempre: true},
                {tipo: 'monitor', texto: 'ticks', valor: function (m) { return m.ticks; }}
            ],
            setup: function (m, g) {
                m.sc = [];
                m.patches().forEach(function (i) {
                    if (random(100) < g['densidad-inicial']) { m.pcolor[i] = 'white'; }
                    m.sc[i] = 'black';
                });
            },
            go: function (m) {
                // cada célula decide su estado futuro (sc) mirando el actual, y después todas lo actualizan
                barajar(m.patches()).forEach(function (i) {
                    var vecVivos = m.vecinos(i, 8).filter(function (j) { return m.pcolor[j] === 'white'; }).length;
                    if (m.pcolor[i] === 'black') { if (vecVivos === 3) { m.sc[i] = 'white'; } }
                    else { if (vecVivos === 2 || vecVivos === 3) { m.sc[i] = 'white'; } }
                });
                m.patches().forEach(function (i) { m.pcolor[i] = m.sc[i]; m.sc[i] = 'black'; });
                m.ticks++;
                return true;
            },
            inicio: 'setup'
        },

        // Juego del más fuerte
        fuerte: {
            mundo: function () { return new Mundo(-16, 16, true); },
            controles: [
                {tipo: 'deslizador', variable: 'num-jugadores', min: 2, max: 100, paso: 1, valor: 50},
                {tipo: 'boton', texto: 'setup', accion: 'setup'},
                {tipo: 'boton', texto: 'juego', accion: 'juego', siempre: true},
                {tipo: 'monitor', texto: 'jugadores', valor: function (m) { return m.tortugas.length; }}
            ],
            setup: function (m, g) {
                var colores = ['rgb(215,50,41)', 'rgb(241,105,19)', 'rgb(237,237,49)', 'rgb(89,176,60)', 'rgb(84,196,196)',
                               'rgb(52,93,169)', 'rgb(124,80,164)', 'rgb(167,27,106)', 'rgb(157,110,72)', 'rgb(44,209,59)'];
                m.crt(g['num-jugadores'], function (t) {
                    m.alAzar(t);
                    t.fuerza = random(100); t.haJugado = false; t.muerta = false;
                    t.label = String(t.fuerza); t.size = 1 + 2 * t.fuerza / 100; t.forma = 'persona';
                    t.color = colores[random(colores.length)];
                });
            },
            juego: function (m) {
                if (m.tortugas.length === 1) { return false; }
                barajar(m.tortugas.slice()).forEach(function (t) { m.mueveAVecino(t); t.haJugado = false; });
                var cerca = function (t) {
                    return m.tortugas.filter(function (o) { return o !== t && m.distancia(t, o) <= 1; });
                };
                barajar(m.tortugas.filter(function (t) { return cerca(t).length > 0; })).forEach(function (t) {
                    t.haJugado = true;
                    var en = cerca(t).filter(function (o) { return !o.haJugado; });
                    if (en.length > 0) {
                        var o = en[random(en.length)];
                        o.haJugado = true;
                        if (random(o.fuerza) < random(t.fuerza)) { o.muerta = true; } else { t.muerta = true; }
                    }
                });
                m.tortugas = m.tortugas.filter(function (t) { return !t.muerta; });
                m.ticks++;
                return true;
            },
            inicio: 'setup'
        }
    };

    ANIMACIONES.modelo = function (div) {
        var M = MODELOS[div.getAttribute('data-modelo')];
        if (!M) { div.textContent = 'Modelo desconocido: ' + div.getAttribute('data-modelo'); return; }
        div.innerHTML = '';
        div.classList.add('modelo-nl'); div.style.display = 'flex';
        var panel = document.createElement('div'); panel.className = 'modelo-controles';
        var lienzo = document.createElement('canvas'); lienzo.className = 'modelo-mundo';
        div.appendChild(panel); div.appendChild(lienzo);
        var nota = document.createElement('div'); nota.className = 'modelo-nota';
        nota.textContent = 'Recreación esquemática del modelo del texto, en el navegador: no es NetLogo.';
        div.appendChild(nota);
        var ctx = lienzo.getContext('2d');
        var g = {}, m = M.mundo(), corriendo = null, botonActivo = null, monitores = [], graficas = [];

        function dibujar() {
            var r = window.devicePixelRatio || 1, lado = lienzo.clientWidth;      // (cuadrado: aspect-ratio en el CSS)
            if (!lado) { return; }
            if (lienzo.width !== Math.round(lado * r)) { lienzo.width = Math.round(lado * r); lienzo.height = Math.round(lado * r); }
            ctx.setTransform(r, 0, 0, r, 0, 0);
            var c = lado / m.n;
            for (var i = 0; i < m.n * m.n; i++) {
                ctx.fillStyle = COLORES_NL[m.pcolor[i]] || m.pcolor[i];
                ctx.fillRect((m.px(i) - m.min) * c, (m.n - 1 - (m.py(i) - m.min)) * c, Math.ceil(c), Math.ceil(c));
            }
            m.tortugas.forEach(function (t) {
                var x = (t.x - m.min + 0.5) * c, y = (m.n - 1 - (t.y - m.min) + 0.5) * c, s = c * (t.size || 1);
                ctx.fillStyle = COLORES_NL[t.color] || t.color;
                if (t.forma === 'persona') {                   // la forma «person», simplificada: cabeza y cuerpo
                    ctx.beginPath(); ctx.arc(x, y - s * 0.28, s * 0.17, 0, 2 * Math.PI); ctx.fill();
                    ctx.beginPath(); ctx.moveTo(x - s * 0.24, y + s * 0.42); ctx.lineTo(x - s * 0.17, y - s * 0.08);
                    ctx.lineTo(x + s * 0.17, y - s * 0.08); ctx.lineTo(x + s * 0.24, y + s * 0.42); ctx.closePath(); ctx.fill();
                } else {
                    ctx.beginPath(); ctx.arc(x, y, s * 0.4, 0, 2 * Math.PI); ctx.fill();
                }
                if (t.label) {
                    ctx.fillStyle = '#fff'; ctx.font = Math.max(8, c * 0.8) + 'px sans-serif'; ctx.textAlign = 'left';
                    ctx.fillText(t.label, x + s * 0.3, y + s * 0.45);
                }
            });
            monitores.forEach(function (mo) { mo.caja.textContent = mo.def.valor(m); });
            graficas.forEach(function (gr) { pintarGrafica(gr); });
        }
        function pintarGrafica(gr) {
            var cv = gr.lienzo, r = window.devicePixelRatio || 1, w = cv.clientWidth || 180, h = 110;
            if (cv.width !== Math.round(w * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); cv.style.height = h + 'px'; }
            var c2 = cv.getContext('2d'); c2.setTransform(r, 0, 0, r, 0, 0); c2.clearRect(0, 0, w, h);
            var d = gr.datos, xmax = Math.max(10, d.length - 1);
            var ymax = gr.def.ymax || Math.max(10, Math.max.apply(null, d.concat([0])));
            c2.strokeStyle = '#999'; c2.lineWidth = 1; c2.strokeRect(24.5, 4.5, w - 30, h - 20);
            c2.fillStyle = '#666'; c2.font = '9px sans-serif'; c2.textAlign = 'right';
            c2.fillText(String(ymax), 21, 12); c2.fillText('0', 21, h - 16);
            c2.textAlign = 'left'; c2.fillText('0', 25, h - 4); c2.textAlign = 'right'; c2.fillText(String(xmax), w - 6, h - 4);
            c2.strokeStyle = '#000'; c2.lineWidth = 1.3; c2.beginPath();
            d.forEach(function (v, k) {
                var x = 25 + (w - 31) * k / xmax, y = h - 16 - (h - 21) * v / ymax;
                if (k === 0) { c2.moveTo(x, y); } else { c2.lineTo(x, y); }
            });
            c2.stroke();
        }
        function anotar() {
            graficas.forEach(function (gr) { gr.datos.push(gr.def.valor(m)); if (gr.datos.length > 2000) { gr.datos.shift(); } });
        }
        function parar() {
            if (corriendo) { clearInterval(corriendo); corriendo = null; }
            if (botonActivo) { botonActivo.classList.remove('activo'); botonActivo = null; }
        }
        function ejecutar(def, boton) {
            if (botonActivo === boton) { parar(); return; }            // pulsar un botón en marcha lo detiene
            parar();
            if (def.accion === M.inicio || def.reinicia) {               // un procedimiento de inicio: ca, y empezar
                m = M.mundo(); graficas.forEach(function (gr) { gr.datos = []; });
                M[def.accion](m, g); anotar(); dibujar(); return;
            }
            if (!(def.siempre || def.bucle)) { M[def.accion](m, g); dibujar(); return; }
            botonActivo = boton; boton.classList.add('activo');
            corriendo = setInterval(function () {
                var sigue = M[def.accion](m, g);
                if (sigue !== false && def.siempre) { anotar(); }
                dibujar();
                if (sigue === false) { parar(); }
            }, 60);
        }

        M.controles.forEach(function (def) {
            var caja = document.createElement('div'); caja.className = 'nl-' + def.tipo;
            if (def.tipo === 'deslizador') {
                g[def.variable] = def.valor;
                var et = document.createElement('div'); et.className = 'nl-etiqueta';
                var nombre = document.createElement('span'); nombre.textContent = def.variable;
                var valor = document.createElement('span'); valor.textContent = def.valor + (def.unidades ? ' ' + def.unidades : '');
                et.appendChild(nombre); et.appendChild(valor);
                var r = document.createElement('input'); r.type = 'range'; r.min = def.min; r.max = def.max; r.step = def.paso; r.value = def.valor;
                r.setAttribute('aria-label', def.variable);
                r.addEventListener('input', function () {
                    g[def.variable] = Number(r.value); valor.textContent = r.value + (def.unidades ? ' ' + def.unidades : '');
                });
                caja.appendChild(r); caja.appendChild(et);
            } else if (def.tipo === 'boton') {
                var b = document.createElement('button'); b.type = 'button'; b.textContent = def.texto;
                if (def.siempre) { var s = document.createElement('span'); s.className = 'nl-siempre'; s.textContent = '↻'; b.appendChild(s); }
                b.addEventListener('click', function () { ejecutar(def, b); });
                caja.appendChild(b);
            } else if (def.tipo === 'monitor') {
                var t = document.createElement('div'); t.className = 'nl-etiqueta'; t.textContent = def.texto;
                var v = document.createElement('div'); v.className = 'nl-valor';
                caja.appendChild(t); caja.appendChild(v); monitores.push({def: def, caja: v});
            } else if (def.tipo === 'grafica') {
                var tt = document.createElement('div'); tt.className = 'nl-etiqueta'; tt.textContent = def.texto;
                var cv = document.createElement('canvas'); cv.style.width = '100%';
                caja.appendChild(tt); caja.appendChild(cv); graficas.push({def: def, lienzo: cv, datos: []});
            }
            panel.appendChild(caja);
        });
        // al cargar la página, el modelo ya preparado (como tras pulsar su botón de inicio)
        M[M.inicio](m, g); anotar();
        if ('ResizeObserver' in window) { new ResizeObserver(function () { dibujar(); }).observe(lienzo); }
        else { requestAnimationFrame(dibujar); window.addEventListener('resize', dibujar); }
    };

    // ------------------------------------------------------------------------------------------------------------------
    // Modelos de «Proyectos»: las reglas que describe el texto de cada proyecto (no son la solución que se pide escribir,
    // sino una forma de ver cómo se comporta el modelo antes de programarlo).

    // Autómata celular elemental (1D): cada fila del mundo es un instante; la regla, un número entre 0 y 255
    MODELOS.automata = {
        mundo: function () { return new Mundo(-50, 50, true); },
        controles: [
            {tipo: 'deslizador', variable: 'regla', min: 0, max: 255, paso: 1, valor: 150},
            {tipo: 'deslizador', variable: 'densidad', min: 0, max: 100, paso: 1, valor: 50, unidades: '%'},
            {tipo: 'boton', texto: 'setup single', accion: 'setup-single', reinicia: true},
            {tipo: 'boton', texto: 'setup random', accion: 'setup-random', reinicia: true},
            {tipo: 'boton', texto: 'go', accion: 'go', siempre: true}
        ],
        'setup-single': function (m) {
            m.fila = 0; m.estado = []; for (var x = 0; x < m.n; x++) { m.estado.push(0); }
            m.estado[Math.floor(m.n / 2)] = 1; MODELOS.automata.pintaFila(m);
        },
        'setup-random': function (m, g) {
            m.fila = 0; m.estado = [];
            for (var x = 0; x < m.n; x++) { m.estado.push(random(100) < g.densidad ? 1 : 0); }
            MODELOS.automata.pintaFila(m);
        },
        pintaFila: function (m) {                    // la fila «fila» (contando desde arriba) con el estado actual
            for (var x = 0; x < m.n; x++) {
                m.pcolor[(m.n - 1 - m.fila) * m.n + x] = m.estado[x] ? 'green' : 'black';
            }
        },
        go: function (m, g) {
            var n = m.n, nuevo = [];
            for (var x = 0; x < n; x++) {            // la configuración (izquierda, ella, derecha) es un número de 0 a 7
                var c = m.estado[(x - 1 + n) % n] * 4 + m.estado[x] * 2 + m.estado[(x + 1) % n];
                nuevo.push((g.regla >> c) & 1);
            }
            m.estado = nuevo;
            if (m.fila < n - 1) { m.fila++; }
            else {                                   // al llegar abajo, las filas suben una (se desplaza el dibujo)
                for (var i = n * n - 1; i >= n; i--) { m.pcolor[i] = m.pcolor[i - n]; }
            }
            MODELOS.automata.pintaFila(m);
            m.ticks++;
            return true;
        },
        inicio: 'setup-single'
    };

    // La regla de la mayoría: cada individuo adopta, a la vez que todos, la opinión mayoritaria entre él y sus 8 vecinos
    MODELOS.mayoria = {
        mundo: function () { return new Mundo(-40, 40, true); },
        controles: [
            {tipo: 'deslizador', variable: 'opinion-azul', min: 0, max: 100, paso: 1, valor: 50, unidades: '%'},
            {tipo: 'boton', texto: 'setup', accion: 'setup'},
            {tipo: 'boton', texto: 'go', accion: 'go', siempre: true},
            {tipo: 'monitor', texto: '% opinión azul', valor: function (m) { return (m.cuenta('blue') / (m.n * m.n) * 100).toFixed(1); }}
        ],
        setup: function (m, g) {
            m.patches().forEach(function (i) { m.pcolor[i] = random(100) < g['opinion-azul'] ? 'blue' : 'green'; });
        },
        go: function (m) {
            var nuevo = m.patches().map(function (i) {
                var azules = (m.pcolor[i] === 'blue' ? 1 : 0) +
                             m.vecinos(i, 8).filter(function (j) { return m.pcolor[j] === 'blue'; }).length;
                return azules >= 5 ? 'blue' : 'green';
            });
            var cambia = nuevo.some(function (c, i) { return c !== m.pcolor[i]; });
            m.pcolor = nuevo; m.ticks++;
            return cambia;                           // se detiene cuando ya nadie cambia de opinión
        },
        inicio: 'setup'
    };

    // Tráfico BML: coches rojos hacia el norte y azules hacia el este, en un toro; cada paso, primero se mueven a la vez
    // todos los rojos que tienen libre el patch de delante, y después los azules
    MODELOS.bml = {
        mundo: function () { return new Mundo(-32, 31, true); },
        controles: [
            {tipo: 'deslizador', variable: 'p', min: 0, max: 1, paso: 0.01, valor: 0.3},
            {tipo: 'boton', texto: 'setup', accion: 'setup'},
            {tipo: 'boton', texto: 'go', accion: 'go', siempre: true},
            {tipo: 'monitor', texto: 'velocidad v(t)', valor: function (m) { return (m.v || 0).toFixed(3); }},
            {tipo: 'grafica', texto: 'velocidad', valor: function (m) { return m.v || 0; }, ymax: 1}
        ],
        setup: function (m, g) {
            m.patches().forEach(function (i) {
                m.pcolor[i] = Math.random() < g.p ? (random(2) === 0 ? 'red' : 'blue') : 'white';
            });
            m.v = 0;
        },
        go: function (m) {
            var mueve = function (color, dx, dy) {
                var libres = m.patches().filter(function (i) {
                    return m.pcolor[i] === color && m.pcolor[m.patch(m.px(i) + dx, m.py(i) + dy)] === 'white';
                });
                libres.forEach(function (i) { m.pcolor[i] = 'white'; m.pcolor[m.patch(m.px(i) + dx, m.py(i) + dy)] = color; });
                return libres.length;
            };
            var coches = m.cuenta('red') + m.cuenta('blue');
            var movidos = mueve('red', 0, 1) + mueve('blue', 1, 0);
            m.v = coches ? movidos / coches : 0; m.ticks++;
            return true;
        },
        inicio: 'setup'
    };

    // Diseminación cultural de Axelrod: cada patch es un individuo con F rasgos, cada uno con q valores posibles. En cada
    // interacción, un individuo al azar y un vecino suyo al azar: con probabilidad igual a la proporción de rasgos que
    // ya comparten, el individuo copia uno de los rasgos en los que difieren. Su color sale de sus tres primeros rasgos.
    MODELOS.axelrod = {
        mundo: function () { return new Mundo(-10, 9, false); },
        controles: [
            {tipo: 'deslizador', variable: 'F', min: 1, max: 10, paso: 1, valor: 5},
            {tipo: 'deslizador', variable: 'q', min: 2, max: 15, paso: 1, valor: 10},
            {tipo: 'boton', texto: 'setup', accion: 'setup'},
            {tipo: 'boton', texto: 'go', accion: 'go', siempre: true},
            {tipo: 'monitor', texto: 'culturas distintas', valor: function (m) {
                var c = {}; (m.cultura || []).forEach(function (v) { c[v.join(',')] = 1; }); return Object.keys(c).length; }}
        ],
        setup: function (m, g) {
            m.F = g.F; m.q = g.q;
            m.cultura = m.patches().map(function () { var v = []; for (var k = 0; k < g.F; k++) { v.push(random(g.q)); } return v; });
            MODELOS.axelrod.colorea(m);
        },
        colorea: function (m) {
            var q = m.q, tono = function (v, k, base) { return v.length > k ? Math.round(base + (255 - base) * v[k] / (q - 1)) : 200; };
            m.patches().forEach(function (i) {
                var v = m.cultura[i];
                m.pcolor[i] = 'rgb(' + tono(v, 0, 70) + ',' + tono(v, 1, 40) + ',' + tono(v, 2, 90) + ')';
            });
        },
        go: function (m) {
            var todos = m.n * m.n;
            for (var paso = 0; paso < todos; paso++) {           // un tick: tantas interacciones como individuos
                var i = random(todos), vs = m.vecinos(i, 4), j = vs[random(vs.length)];
                var a = m.cultura[i], b = m.cultura[j], iguales = 0, distintos = [];
                for (var k = 0; k < m.F; k++) { if (a[k] === b[k]) { iguales++; } else { distintos.push(k); } }
                if (distintos.length > 0 && Math.random() < iguales / m.F) {
                    var r = distintos[random(distintos.length)]; a[r] = b[r];
                }
            }
            MODELOS.axelrod.colorea(m); m.ticks++;
            // se detiene cuando cada par de vecinos comparte todos sus rasgos o ninguno (ya no puede cambiar nada)
            return m.patches().some(function (i) {
                return m.vecinos(i, 4).some(function (j) {
                    var s = 0; for (var k = 0; k < m.F; k++) { if (m.cultura[i][k] === m.cultura[j][k]) { s++; } }
                    return s > 0 && s < m.F;
                });
            });
        },
        inicio: 'setup'
    };

    // ------------------------------------------------------------------------------------------------------------------
    function iniciar() {
        var divs = document.querySelectorAll('div.animacion[data-animacion]');
        for (var i = 0; i < divs.length; i++) {
            var div = divs[i];
            if (div.getAttribute('data-iniciada')) { continue; }
            div.setAttribute('data-iniciada', '1');
            colocar(div);
            var f = ANIMACIONES[div.getAttribute('data-animacion')];
            if (!f) { div.textContent = 'Animación desconocida: ' + div.getAttribute('data-animacion'); continue; }
            try { f(div); } catch (e) { console.error(e); }
        }
    }
    function trasDibujar(fn) {            // el mismo despachador que los scripts del sistema (md/autoevaluacion.js…)
        if (!window.libroTrasDibujar) {
            window.libroTrasDibujar = [];
            var despachar = function () {
                window.libroTrasDibujar.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
            };
            window.markdeepOptions = window.markdeepOptions || [];
            if (Array.isArray(window.markdeepOptions)) {
                window.markdeepOptions.push({postRenderCallback: despachar});
            } else {
                var anterior = window.markdeepOptions.postRenderCallback;
                window.markdeepOptions.postRenderCallback = function () { if (anterior) { anterior(); } despachar(); };
            }
        }
        window.libroTrasDibujar.push(fn);
    }
    trasDibujar(iniciar);
})();
