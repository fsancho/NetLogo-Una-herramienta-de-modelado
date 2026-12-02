#=
figuras.jl — las figuras de «Proyectos» que se generan en Julia (sustituyen a imágenes ajenas del original).

    julia Temas/Proyectos/img/figuras.jl

Escribe, en esta carpeta:
  · sistema_l_evolucion.svg  Las primeras iteraciones del sistema-L F → FF−[−F+F+F]+[+F−F−F]: un tallo que se ramifica
                             hasta formar un árbol (figura «fig-Lsistema»).
  · sistema_l_plantas.svg    Cuatro plantas generadas con sistemas-L con corchetes, cada una con sus reglas y su ángulo
                             (ilustra el ejercicio de los sistemas-L).
  · snake_pantalla.svg       Esquema de una pantalla del juego Snake, monocroma como las de las máquinas antiguas
                             (figura «fig-snake1»).
  · snake_esfera.svg         Una serpiente de bolitas que recorre la superficie de una esfera (figura «fig-snake3»).
  · topologias.svg           Toro, botella de Klein y plano proyectivo: el cuadrado con sus lados identificados y la
                             superficie que resulta (figura «fig-Klein»).
Sin paquetes: solo Julia base.
=#

const LETRA = "font-family=\"'Latin Modern Roman','CMU Serif','Times New Roman',serif\""
const MONO = "font-family=\"'Courier New','Latin Modern Mono',monospace\""

num(x) = string(round(x; digits = 2))
rgb(r, g, b) = "rgb($(round(Int, r)),$(round(Int, g)),$(round(Int, b)))"
"Mezcla lineal de dos colores (tuplas RGB de 0 a 255): `t = 0` da `a`, `t = 1` da `b`."
mezcla(a, b, t) = rgb(((1 - t) .* a .+ t .* b)...)

"Un SVG de `ancho`×`alto` puntos con el contenido dado; lo guarda junto a este fichero."
function guardar_svg(nombre, ancho, alto, contenido)
    f = joinpath(@__DIR__, nombre)
    write(f, """<svg xmlns="http://www.w3.org/2000/svg" width="$(num(ancho))pt" height="$(num(alto))pt" viewBox="0 0 $(num(ancho)) $(num(alto))">
    $contenido
    </svg>
    """)
    println("  ✓ ", nombre, " (", filesize(f) ÷ 1024, " KB)")
end

# ── Sistemas-L: reescritura e interpretación con una tortuga ─────────────────────────────────────────────────────────
"""
    reescribir(axioma, reglas, n) -> String

Aplica `n` veces las reglas (un `Dict` de símbolo a cadena) a TODOS los símbolos a la vez; los símbolos sin regla
se copian tal cual.
"""
function reescribir(axioma, reglas, n)
    cadena = axioma
    for _ in 1:n
        cadena = join(get(reglas, c, string(c)) for c in cadena)
    end
    return cadena
end

"""
    interpretar(cadena, angulo) -> (segmentos, hojas)

La tortuga lee la cadena: `F` avanza una unidad dibujando, `f` avanza sin dibujar, `+` gira a la izquierda y `-` a la
derecha `angulo` grados, `[` guarda su estado en una pila y `]` lo recupera (el final de una rama). Devuelve los
segmentos `(x1, y1, x2, y2, profundidad)` (la profundidad: cuántos corchetes hay abiertos) y los puntos donde acaba
cada rama (para dibujar allí una hoja).
"""
function interpretar(cadena, angulo)
    x, y, rumbo, prof = 0.0, 0.0, 90.0, 0             # (empieza mirando hacia arriba)
    pila = Tuple{Float64, Float64, Float64, Int}[]
    segmentos = NTuple{5, Float64}[]
    hojas = Tuple{Float64, Float64}[]
    for c in cadena
        if c == 'F' || c == 'f'
            nx, ny = x + cosd(rumbo), y + sind(rumbo)
            c == 'F' && push!(segmentos, (x, y, nx, ny, prof))
            x, y = nx, ny
        elseif c == '+'
            rumbo += angulo
        elseif c == '-'
            rumbo -= angulo
        elseif c == '['
            push!(pila, (x, y, rumbo, prof))
            prof += 1
        elseif c == ']'
            push!(hojas, (x, y))
            x, y, rumbo, prof = pop!(pila)
        end
    end
    push!(hojas, (x, y))
    return segmentos, hojas
end

const MARRON = (105, 78, 52)
const VERDE = (70, 135, 55)

"""
    dibujar_planta(io, segmentos, hojas, caja; grosor, hoja) -> nothing

Dibuja la planta ajustada a la caja `(x, y, ancho, alto)` del SVG (la base, abajo y centrada). Cada nivel de
ramificación lleva su color (del marrón del tronco al verde de las ramas finas) y su grosor; los segmentos seguidos
de un mismo nivel van en un solo trazo. Con `hoja > 0`, un óvalo verde al final de cada rama.
"""
function dibujar_planta(io, segmentos, hojas, caja; grosor = 2.0, hoja = 0.0, colores = (MARRON, VERDE))
    xs = [s[i] for s in segmentos for i in (1, 3)]
    ys = [s[i] for s in segmentos for i in (2, 4)]
    x0, x1, y0, y1 = minimum(xs), maximum(xs), minimum(ys), maximum(ys)
    bx, by, bw, bh = caja
    e = min(bw / max(x1 - x0, 1e-9), bh / max(y1 - y0, 1e-9))
    X(x) = bx + bw / 2 + (x - (x0 + x1) / 2) * e
    Y(y) = by + bh - (y - y0) * e
    pmax = Int(maximum(s[5] for s in segmentos))
    trazos = [IOBuffer() for _ in 0:pmax]
    ultimo = fill((NaN, NaN), pmax + 1)
    for (xa, ya, xb, yb, p) in segmentos
        k = Int(p) + 1
        ultimo[k] == (xa, ya) || print(trazos[k], "M", num(X(xa)), " ", num(Y(ya)))
        print(trazos[k], "L", num(X(xb)), " ", num(Y(yb)))
        ultimo[k] = (xb, yb)
    end
    for k in 1:pmax+1
        t = pmax == 0 ? 0.0 : (k - 1) / pmax
        println(io, """<path d="$(String(take!(trazos[k])))" fill="none" stroke="$(mezcla(colores..., t))" stroke-width="$(num(grosor * 0.72^(k - 1)))" stroke-linecap="round" stroke-linejoin="round"/>""")
    end
    if hoja > 0
        print(io, """<g fill="$(rgb(95, 170, 60))" fill-opacity="0.75">""")
        for (x, y) in hojas
            print(io, """<circle cx="$(num(X(x)))" cy="$(num(Y(y)))" r="$(num(hoja))"/>""")
        end
        println(io, "</g>")
    end
end

"Una flecha horizontal sencilla de `x1` a `x2` a la altura `y`."
function flecha(io, x1, x2, y; color = "rgb(90,90,90)", ancho = 0.8, punta = 3.0)
    println(io, """<line x1="$(num(x1))" y1="$(num(y))" x2="$(num(x2 - punta))" y2="$(num(y))" stroke="$color" stroke-width="$ancho"/>""")
    println(io, """<path d="M$(num(x2)) $(num(y))L$(num(x2 - punta * 1.6)) $(num(y - punta * 0.8))L$(num(x2 - punta * 1.6)) $(num(y + punta * 0.8))Z" fill="$color"/>""")
end

function figura_sistema_l_evolucion()
    reglas = Dict('F' => "FF-[-F+F+F]+[+F-F-F]")
    angulo = 22.5
    n = 5                                                # (iteraciones 0 a 4)
    ancho_caja, alto_caja, hueco = 52.0, 90.0, 14.0
    m = 6.0
    ancho = m * 2 + n * ancho_caja + (n - 1) * hueco
    alto = alto_caja + 2m + 52
    io = IOBuffer()
    for k in 0:n-1
        cadena = reescribir("F", reglas, k)
        segmentos, hojas = interpretar(cadena, angulo)
        bx = m + k * (ancho_caja + hueco)
        # (todas con la misma altura: la escala de cada una, la que llena la caja)
        dibujar_planta(io, segmentos, hojas, (bx, m, ancho_caja, alto_caja); grosor = 3.2)
        println(io, """<text x="$(num(bx + ancho_caja / 2))" y="$(num(m + alto_caja + 17))" font-size="14" text-anchor="middle" $LETRA><tspan font-style="italic">n</tspan> = $k</text>""")
        k < n - 1 && flecha(io, bx + ancho_caja + 3, bx + ancho_caja + hueco - 3, m + alto_caja * 0.6)
    end
    println(io, """<text x="$(num(ancho / 2))" y="$(num(alto - 22))" font-size="13" text-anchor="middle" $LETRA>Axioma <tspan font-style="italic">F</tspan>, ángulo 22,5°</text>""")
    println(io, """<text x="$(num(ancho / 2))" y="$(num(alto - 5))" font-size="13" text-anchor="middle" $LETRA>regla <tspan font-style="italic">F</tspan> → <tspan font-style="italic">FF</tspan>−[−<tspan font-style="italic">F</tspan>+<tspan font-style="italic">F</tspan>+<tspan font-style="italic">F</tspan>]+[+<tspan font-style="italic">F</tspan>−<tspan font-style="italic">F</tspan>−<tspan font-style="italic">F</tspan>]</text>""")
    guardar_svg("sistema_l_evolucion.svg", ancho, alto, String(take!(io)))
end

function figura_sistema_l_plantas()
    # (cuatro sistemas-L clásicos de «The Algorithmic Beauty of Plants», Prusinkiewicz y Lindenmayer, cap. 1)
    plantas = [("F", Dict('F' => "F[+F]F[-F][F]"), 20.0, 4, ["F → F[+F]F[−F][F]"], "20°"),
               ("X", Dict('X' => "F[+X]F[-X]+X", 'F' => "FF"), 20.0, 6, ["X → F[+X]F[−X]+X", "F → FF"], "20°"),
               ("X", Dict('X' => "F[+X][-X]FX", 'F' => "FF"), 25.7, 6, ["X → F[+X][−X]FX", "F → FF"], "25,7°"),
               ("X", Dict('X' => "F-[[X]+X]+F[+FX]-X", 'F' => "FF"), 22.5, 5, ["X → F−[[X]+X]+F[+FX]−X", "F → FF"], "22,5°")]
    ancho_caja, alto_caja, hueco, m = 114.0, 140.0, 10.0, 6.0
    ancho = 2m + 4ancho_caja + 3hueco
    alto = alto_caja + 2m + 46
    io = IOBuffer()
    for (i, (axioma, reglas, angulo, n, textos, textoangulo)) in enumerate(plantas)
        segmentos, hojas = interpretar(reescribir(axioma, reglas, n), angulo)
        bx = m + (i - 1) * (ancho_caja + hueco)
        dibujar_planta(io, segmentos, hojas, (bx, m, ancho_caja, alto_caja); grosor = 3.0, hoja = 1.3)
        for (k, texto) in enumerate([textos; "ángulo $textoangulo"])     # (las reglas y el ángulo, debajo)
            println(io, """<text x="$(num(bx + ancho_caja / 2))" y="$(num(m + alto_caja + 3 + 12k))" font-size="10" text-anchor="middle" $LETRA>$texto</text>""")
        end
    end
    guardar_svg("sistema_l_plantas.svg", ancho, alto, String(take!(io)))
end

# ── El juego Snake: una pantalla esquemática ─────────────────────────────────────────────────────────────────────────
function figura_snake_pantalla()
    columnas, filas, c = 30, 22, 6.0                     # (la cuadrícula del mundo y el lado de cada celda)
    fosforo, fondo = "rgb(150,235,150)", "rgb(12,22,14)"
    mx, arriba = 10.0, 24.0
    ancho, alto = columnas * c + 2mx, filas * c + arriba + mx
    io = IOBuffer()
    println(io, """<rect x="0" y="0" width="$(num(ancho))" height="$(num(alto))" rx="10" fill="$fondo"/>""")
    println(io, """<text x="$(num(mx))" y="$(num(arriba - 8))" font-size="10" fill="$fosforo" $MONO font-weight="bold">SNAKE</text>""")
    println(io, """<text x="$(num(ancho - mx))" y="$(num(arriba - 8))" font-size="10" fill="$fosforo" $MONO text-anchor="end">PUNTOS 0140</text>""")
    celda(i, j; hueco = 0.6) = """<rect x="$(num(mx + i * c + hueco))" y="$(num(arriba + j * c + hueco))" width="$(num(c - 2hueco))" height="$(num(c - 2hueco))"/>"""
    # La pared: las celdas del borde, como bloques
    print(io, """<g fill="$fosforo" fill-opacity="0.55">""")
    for i in 0:columnas-1, j in 0:filas-1
        (i in (0, columnas - 1) || j in (0, filas - 1)) && print(io, celda(i, j))
    end
    println(io, "</g>")
    # Unos obstáculos dentro del mundo
    print(io, """<g fill="$fosforo" fill-opacity="0.55">""")
    for (i, j) in [(8, 6), (9, 6), (10, 6), (20, 14), (20, 15), (20, 16), (21, 16)]
        print(io, celda(i, j))
    end
    println(io, "</g>")
    # La serpiente: una cadena de celdas, desde la cola, siguiendo los movimientos (D, I, A, B: derecha, izquierda…)
    movimientos = "DDDDDDDDAAAAADDDDDDDDBBBBBBBBBIIIIIAAA"
    paso = Dict('D' => (1, 0), 'I' => (-1, 0), 'A' => (0, -1), 'B' => (0, 1))
    i, j = 4, 17
    cuerpo = [(i, j)]
    for m in movimientos
        di, dj = paso[m]
        i, j = i + di, j + dj
        push!(cuerpo, (i, j))
    end
    print(io, """<g fill="$fosforo">""")
    for (i, j) in cuerpo[1:end-1]
        print(io, celda(i, j; hueco = 0.4))
    end
    println(io, "</g>")
    hi, hj = cuerpo[end]                                 # (la cabeza: una celda llena con un ojo)
    println(io, """<rect x="$(num(mx + hi * c))" y="$(num(arriba + hj * c))" width="$(num(c))" height="$(num(c))" fill="$fosforo"/>""")
    println(io, """<circle cx="$(num(mx + (hi + 0.5) * c))" cy="$(num(arriba + (hj + 0.35) * c))" r="1" fill="$fondo"/>""")
    # La comida: rombos sueltos
    for (i, j) in [(24, 4), (5, 9), (14, 19), (25, 18), (17, 3)]
        x, y = mx + (i + 0.5) * c, arriba + (j + 0.5) * c
        println(io, """<path d="M$(num(x)) $(num(y - 2.6))L$(num(x + 2.6)) $(num(y))L$(num(x)) $(num(y + 2.6))L$(num(x - 2.6)) $(num(y))Z" fill="$fosforo"/>""")
    end
    guardar_svg("snake_pantalla.svg", ancho, alto, String(take!(io)))
end

# ── Snake sobre una esfera ───────────────────────────────────────────────────────────────────────────────────────────
normalizar(v) = v ./ sqrt(sum(abs2, v))
"Gira un punto alrededor del eje x un ángulo `a` (la inclinación con la que miramos la esfera)."
girar_x(p, a) = (p[1], p[2] * cos(a) - p[3] * sin(a), p[2] * sin(a) + p[3] * cos(a))

function figura_snake_esfera()
    R, m = 100.0, 8.0
    cx = cy = R + m
    ancho = alto = 2R + 2m
    inclinacion = 0.45
    # Un punto de la esfera unidad, ya girado; la vista es ortogonal: (x, y) en pantalla, z hacia quien mira.
    vista(p) = girar_x(p, inclinacion)
    pantalla(q) = (cx + R * q[1], cy - R * q[2])
    io = IOBuffer()
    println(io, """<defs>
    <radialGradient id="esfera" cx="0.38" cy="0.32" r="0.75"><stop offset="0" stop-color="rgb(150,185,235)"/><stop offset="0.55" stop-color="rgb(55,90,165)"/><stop offset="1" stop-color="rgb(18,30,70)"/></radialGradient>
    <radialGradient id="bola" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="rgb(215,245,170)"/><stop offset="0.5" stop-color="rgb(95,175,60)"/><stop offset="1" stop-color="rgb(35,90,30)"/></radialGradient>
    <radialGradient id="cabeza" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="rgb(255,250,190)"/><stop offset="0.5" stop-color="rgb(215,195,60)"/><stop offset="1" stop-color="rgb(120,100,20)"/></radialGradient>
    <radialGradient id="comida" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="rgb(255,200,190)"/><stop offset="0.5" stop-color="rgb(215,60,50)"/><stop offset="1" stop-color="rgb(110,20,20)"/></radialGradient>
    </defs>""")
    println(io, """<circle cx="$(num(cx))" cy="$(num(cy))" r="$R" fill="url(#esfera)"/>""")
    # Unos paralelos y meridianos (solo la mitad visible): la «cuadrícula» del mundo de la serpiente
    print(io, """<g fill="none" stroke="white" stroke-opacity="0.18" stroke-width="0.6">""")
    curvas = [[(cos(t) * cos(φ), sin(φ), sin(t) * cos(φ)) for t in range(0, 2π; length = 121)] for φ in (-60:30:60) .* (π / 180)]
    append!(curvas, [[(cos(φ) * cos(λ), sin(φ), cos(φ) * sin(λ)) for φ in range(-π / 2, π / 2; length = 61)] for λ in (0:30:150) .* (π / 180)])
    for curva in curvas, k in 1:length(curva)-1
        a, b = vista(curva[k]), vista(curva[k+1])
        (a[3] > 0 && b[3] > 0) || continue
        pa, pb = pantalla(a), pantalla(b)
        print(io, """<line x1="$(num(pa[1]))" y1="$(num(pa[2]))" x2="$(num(pb[1]))" y2="$(num(pb[2]))"/>""")
    end
    println(io, "</g>")
    # El camino de la serpiente: una curva que serpentea alrededor del ecuador, proyectada sobre la esfera
    camino(t) = normalizar((cos(t), 0.5 * sin(2.5t) + 0.1, sin(t)))
    ts = range(-1.3, 2.3; length = 4000)
    puntos = [camino(t) for t in ts]
    largo = [0.0; cumsum([sqrt(sum(abs2, puntos[k+1] .- puntos[k])) for k in 1:length(puntos)-1])]
    separacion = 0.115                                   # (distancia entre bolitas, en radios)
    bolitas = Tuple{Tuple{Float64, Float64, Float64}, String, Float64}[]
    s = 0.0
    k = 1
    while s ≤ largo[end]
        while largo[k] < s
            k += 1
        end
        push!(bolitas, (vista(puntos[k]), "bola", 0.062))
        s += separacion
    end
    bolitas[end] = (bolitas[end][1], "cabeza", 0.085)    # (la cabeza, al final del camino)
    push!(bolitas, (vista(normalizar((0.25, -0.45, 0.85))), "comida", 0.05))
    for (q, relleno, r) in sort(bolitas; by = b -> b[1][3])  # (de atrás adelante; las de detrás no se ven)
        q[3] > 0.05 || continue
        p = pantalla(q)
        println(io, """<circle cx="$(num(p[1]))" cy="$(num(p[2]))" r="$(num(R * r))" fill="url(#$relleno)" stroke="rgb(20,50,20)" stroke-width="0.4"/>""")
    end
    guardar_svg("snake_esfera.svg", ancho, alto, String(take!(io)))
end

# ── Topologías: el cuadrado con sus lados identificados y su superficie ──────────────────────────────────────────────
"Una punta de flecha (o dos, `doble`) en el punto medio del segmento de `a` a `b`, apuntando hacia `b`."
function punta_en_lado(io, a, b; doble = false, tam = 9.0)
    d = normalizar(b .- a)
    nrm = (-d[2], d[1])
    medio = (a .+ b) ./ 2
    for desplazamiento in (doble ? (-4.5, 4.5) : (0.0,))
        p = medio .+ d .* (desplazamiento + tam / 2)
        i = p .- d .* tam .+ nrm .* (tam * 0.6)
        j = p .- d .* tam .- nrm .* (tam * 0.6)
        println(io, """<polyline points="$(num(i[1])),$(num(i[2])) $(num(p[1])),$(num(p[2])) $(num(j[1])),$(num(j[2]))" fill="none" stroke="black" stroke-width="1.8" stroke-linejoin="miter"/>""")
    end
end

"""
El cuadrado de lado `l` con su esquina superior izquierda en `(x, y)`; `arriba` y `abajo` (dobles) apuntan a la
derecha si son `+1` y a la izquierda si son `-1`; `izquierda` y `derecha` (simples), hacia arriba si son `+1`.
"""
function cuadrado_identificado(io, x, y, l, arriba, abajo, izquierda, derecha)
    println(io, """<rect x="$(num(x))" y="$(num(y))" width="$(num(l))" height="$(num(l))" fill="rgb(248,248,248)" stroke="black" stroke-width="1"/>""")
    lado(p, q, sentido) = sentido > 0 ? (p, q) : (q, p)
    punta_en_lado(io, lado((x, y), (x + l, y), arriba)...; doble = true)
    punta_en_lado(io, lado((x, y + l), (x + l, y + l), abajo)...; doble = true)
    punta_en_lado(io, lado((x, y + l), (x, y), izquierda)...)
    punta_en_lado(io, lado((x + l, y + l), (x + l, y), derecha)...)
end

"""
    dibujar_superficie(io, f, us, vs, centro, tam; azimut, elevacion, color)

Dibuja la superficie paramétrica `f(u, v) -> (x, y, z)` como una malla de cuadriláteros, proyectada en vista
ortogonal desde la dirección dada y ajustada a un cuadrado de lado `tam` alrededor de `centro`. Algoritmo del pintor:
los cuadriláteros se dibujan de atrás adelante, cada uno con el tono que le da una luz (por las dos caras).
"""
function dibujar_superficie(io, f, us, vs, centro, tam; azimut = 0.6, elevacion = 0.5, color = (175, 200, 230))
    # La vista: un giro alrededor del eje z (azimut) y otro alrededor del eje x (elevación)
    function ver(p)
        x, y, z = p
        x, y = x * cos(azimut) - y * sin(azimut), x * sin(azimut) + y * cos(azimut)
        y, z = y * cos(elevacion) - z * sin(elevacion), y * sin(elevacion) + z * cos(elevacion)
        return (x, z, -y)                                # (pantalla: x a la derecha, z arriba; profundidad: −y)
    end
    P = [ver(f(u, v)) for u in us, v in vs]
    xs, ys = first.(P), getindex.(P, 2)
    e = tam / max(maximum(xs) - minimum(xs), maximum(ys) - minimum(ys))
    mx, my = (maximum(xs) + minimum(xs)) / 2, (maximum(ys) + minimum(ys)) / 2
    S(q) = (centro[1] + (q[1] - mx) * e, centro[2] - (q[2] - my) * e)
    luz = normalizar((-0.4, 0.7, 0.6))
    caras = []
    for i in 1:length(us)-1, j in 1:length(vs)-1
        a, b, c, d = P[i, j], P[i+1, j], P[i+1, j+1], P[i, j+1]
        n = normalizar(Tuple(cross3(c .- a, d .- b)) .+ 1e-12)
        brillo = 0.45 + 0.55 * abs(sum(n .* luz))
        profundidad = (a[3] + b[3] + c[3] + d[3]) / 4
        push!(caras, (profundidad, (a, b, c, d), brillo))
    end
    sort!(caras; by = c -> -c[1])                        # (primero las más lejanas)
    for (_, esquinas, brillo) in caras
        pts = join(("$(round(S(q)[1]; digits = 1)),$(round(S(q)[2]; digits = 1))" for q in esquinas), " ")
        relleno = rgb((brillo .* color)...)
        println(io, """<polygon points="$pts" fill="$relleno" stroke="rgb(60,70,90)" stroke-width="0.2" stroke-linejoin="round"/>""")
    end
end
cross3(a, b) = (a[2] * b[3] - a[3] * b[2], a[3] * b[1] - a[1] * b[3], a[1] * b[2] - a[2] * b[1])

"El toro: un círculo de radio `r` que gira alrededor de un eje a distancia `R`."
toro(u, v; R = 2.0, r = 0.8) = ((R + r * cos(v)) * cos(u), (R + r * cos(v)) * sin(u), r * sin(v))

"La botella de Klein con su forma clásica de botella (la inmersión de la que parten casi todos los dibujos)."
function klein(u, v)
    cu, su = cos(u), sin(u)
    x = -2 / 15 * cu * (3cos(v) - 30su + 90cu^4 * su - 60cu^6 * su + 5cu * cos(v) * su)
    y = -1 / 15 * su * (3cos(v) - 3cu^2 * cos(v) - 48cu^4 * cos(v) + 48cu^6 * cos(v) - 60su + 5cu * cos(v) * su -
                        5cu^3 * cos(v) * su - 80cu^5 * cos(v) * su + 80cu^7 * cos(v) * su)
    z = 2 / 15 * (3 + 5cu * su) * sin(v)
    return (x, y, z)
end

"""
La superficie de Boy, una inmersión del plano proyectivo en el espacio (parametrización de Bryant y Kusner): `w`
recorre el disco unidad, `w = ρ·e^{iθ}`.
"""
function boy(ρ, θ)
    w = ρ * cis(θ)
    den = w^6 + sqrt(5) * w^3 - 1
    g1 = -1.5 * imag(w * (1 - w^4) / den)
    g2 = -1.5 * real(w * (1 + w^4) / den)
    g3 = imag((1 + w^6) / den) - 0.5
    g = g1^2 + g2^2 + g3^2
    return (g1 / g, g2 / g, g3 / g)
end

function figura_topologias()
    l, m, fila = 64.0, 8.0, 100.0                        # (lado del cuadrado, margen, alto de cada fila)
    ancho, alto = 340.0, 3fila + 4
    io = IOBuffer()
    xs = m + l + 12                                      # (comienzo de la flecha)
    centro_x = xs + 30 + 50                              # (centro del dibujo de la superficie)
    filas = [("Toro", (1, 1, 1, 1), toro, range(0, 2π; length = 29), range(0, 2π; length = 13), (0.0, 0.85)),
             ("Botella de Klein", (1, 1, 1, -1), klein, range(0, π; length = 37), range(0, 2π; length = 13), (0.0, 2.3)),
             ("Plano proyectivo", (1, -1, 1, -1), boy, range(0.0, 1.0; length = 13), range(0, 2π; length = 37), (0.0, 1.94))]
    for (k, (nombre, (ar, ab, iz, de), f, us, vs, (az, el))) in enumerate(filas)
        y0 = (k - 1) * fila + (fila - l) / 2
        cuadrado_identificado(io, m, y0, l, ar, ab, iz, de)
        flecha(io, xs, xs + 26, y0 + l / 2; color = "black", ancho = 1.0)
        dibujar_superficie(io, f, us, vs, (centro_x, y0 + l / 2), 88.0; azimut = az, elevacion = el)
        println(io, """<text x="$(num(centro_x + 56))" y="$(num(y0 + l / 2 + 5))" font-size="15" $LETRA>$nombre</text>""")
    end
    guardar_svg("topologias.svg", ancho, alto, String(take!(io)))
end

if abspath(PROGRAM_FILE) == @__FILE__
    figura_sistema_l_evolucion()
    figura_sistema_l_plantas()
    figura_snake_pantalla()
    figura_snake_esfera()
    figura_topologias()
end
