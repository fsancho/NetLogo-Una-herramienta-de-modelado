#=
figuras.jl — las figuras de «Grafos y redes» que se generan en Julia.

    julia Temas/Grafos_y_Redes/img/figuras.jl

Escribe, en esta carpeta (las dos del ejercicio de las cicloides):
  · hipotrocoide.svg  Una circunferencia que rueda POR DENTRO de otra, tres veces más grande, y la curva que traza un
                      punto unido rígidamente a ella, fuera de su borde (una hipotrocoide de tres lazos).
  · cicloide.svg      Una circunferencia de radio a que rueda sobre una recta, dibujada en tres posiciones, y la cicloide
                      que traza un punto de su borde.
Sin paquetes: solo Julia.
=#

const LETRA = "font-family=\"'Latin Modern Roman','CMU Serif','Times New Roman',serif\""
const ROJO = "rgb(200,30,30)"
const AZUL = "rgb(30,80,170)"
const VERDE = "rgb(40,140,40)"

num(x) = string(round(x; digits = 2))

"Un SVG de `ancho`×`alto` puntos con el contenido dado; lo guarda junto a este fichero."
function guardar_svg(nombre, ancho, alto, contenido)
    f = joinpath(@__DIR__, nombre)
    write(f, """<svg xmlns="http://www.w3.org/2000/svg" width="$(num(ancho))pt" height="$(num(alto))pt" viewBox="0 0 $(num(ancho)) $(num(alto))">
    $contenido
    </svg>
    """)
    println("  ✓ ", nombre, " (", filesize(f), " bytes)")
end

"Una polilínea con los puntos (x, y) ya en coordenadas del dibujo."
polilinea(puntos; color, grosor) =
    """<polyline fill="none" stroke="$color" stroke-width="$grosor" stroke-linejoin="round" points="$(join(("$(num(x)),$(num(y))" for (x, y) in puntos), " "))"/>"""

circulo(x, y, r; borde = "none", relleno = "none", grosor = 0.8) =
    """<circle cx="$(num(x))" cy="$(num(y))" r="$(num(r))" fill="$relleno" stroke="$borde" stroke-width="$grosor"/>"""

linea(x1, y1, x2, y2; color, grosor = 0.8) =
    """<line x1="$(num(x1))" y1="$(num(y1))" x2="$(num(x2))" y2="$(num(y2))" stroke="$color" stroke-width="$grosor"/>"""

# ── La hipotrocoide: una circunferencia que rueda dentro de otra ─────────────────────────────────────────────────────
"""
    hipotrocoide(t, R, r, d) -> (x, y)

El punto trazado cuando una circunferencia de radio `r` rueda sin deslizar por dentro de otra de radio `R`, a distancia
`d` del centro de la que rueda: su centro gira en torno al origen (radio `R - r`, ángulo `t`) y ella gira en sentido
contrario, un ángulo `(R - r)/r · t`.
"""
hipotrocoide(t, R, r, d) = ((R - r) * cos(t) + d * cos((R - r) / r * t),
                            (R - r) * sin(t) - d * sin((R - r) / r * t))

function figura_hipotrocoide()
    R, r, d = 3.0, 1.0, 2.6                              # (R/r = 3: tres lazos; d > r: el punto, fuera del borde)
    e = 22.0                                             # (una unidad: 22 puntos)
    m = 6.0
    lado = 2 * ((R - r) + d) * e + 2m
    X(x) = lado / 2 + x * e
    Y(y) = lado / 2 - y * e                              # (el eje y, hacia arriba)
    io = IOBuffer()
    # La circunferencia fija
    println(io, circulo(X(0), Y(0), R * e; borde = AZUL, relleno = "rgb(238,243,250)", grosor = 1))
    println(io, circulo(X(0), Y(0), 1.2; relleno = AZUL))
    # La curva completa (t de 0 a 2π: con R/r entero se cierra en una vuelta)
    curva = [hipotrocoide(t, R, r, d) for t in range(0, 2π; length = 600)]
    println(io, polilinea([(X(x), Y(y)) for (x, y) in curva]; color = ROJO, grosor = 1.3))
    # La circunferencia que rueda, en una posición, con sus radios (para ver que gira) y el brazo hasta el punto
    t = 2.2
    cx, cy = (R - r) * cos(t), (R - r) * sin(t)
    giro = -(R - r) / r * t                              # (lo que ha girado sobre sí misma)
    for k in 0:11
        α = giro + k * π / 6
        println(io, linea(X(cx), Y(cy), X(cx + r * cos(α)), Y(cy + r * sin(α)); color = VERDE, grosor = 0.4))
    end
    println(io, circulo(X(cx), Y(cy), r * e; borde = VERDE, grosor = 1.1))
    px, py = hipotrocoide(t, R, r, d)
    println(io, linea(X(cx), Y(cy), X(px), Y(py); color = "rgb(80,80,80)", grosor = 0.8))
    println(io, circulo(X(cx), Y(cy), 1.6; relleno = VERDE))
    println(io, circulo(X(px), Y(py), 2.4; relleno = ROJO, borde = "white", grosor = 0.6))
    guardar_svg("hipotrocoide.svg", lado, lado, String(take!(io)))
end

# ── La cicloide: una circunferencia que rueda sobre una recta ────────────────────────────────────────────────────────
"La cicloide de radio `a`: el punto del borde que en `t = 0` toca la recta, cuando el círculo ha girado `t` radianes."
cicloide(t, a) = (a * (t - sin(t)), a * (1 - cos(t)))

function figura_cicloide()
    a = 1.0
    e = 26.0                                             # (una unidad: 26 puntos)
    m = 8.0
    tmin, tmax = -1.5, 2π + 1.5                          # (un arco entero y un trozo de los vecinos)
    xmin, xmax = -1.8, 2π + 1.8
    ancho, alto = (xmax - xmin) * e + 2m, 2.35a * e + 2m
    X(x) = m + (x - xmin) * e
    Y(y) = m + 2.2a * e - y * e
    io = IOBuffer()
    # La recta sobre la que rueda
    println(io, linea(X(xmin), Y(0), X(xmax), Y(0); color = "black", grosor = 0.7))
    # El círculo en tres posiciones: al empezar, en lo alto del arco y al acabar
    for (k, t) in enumerate((0.0, π, 2π))
        cx, cy = a * t, a
        px, py = cicloide(t, a)
        println(io, circulo(X(cx), Y(cy), a * e; borde = AZUL, grosor = 0.7))
        println(io, linea(X(cx), Y(cy), X(px), Y(py); color = AZUL, grosor = 0.7))
        println(io, circulo(X(cx), Y(cy), 1.8; relleno = AZUL))
        if k == 1                                        # (el radio a, en el primero)
            println(io, linea(X(cx - a), Y(cy), X(cx), Y(cy); color = AZUL, grosor = 0.7))
            println(io, """<text x="$(num(X(cx - a / 2)))" y="$(num(Y(cy) - 3))" font-size="10" font-style="italic" text-anchor="middle" $LETRA>a</text>""")
        end
    end
    # La curva
    curva = [cicloide(t, a) for t in range(tmin, tmax; length = 400)]
    println(io, polilinea([(X(x), Y(y)) for (x, y) in curva]; color = ROJO, grosor = 1.6))
    for t in (0.0, π, 2π)                                # (el punto que traza, en cada posición dibujada)
        px, py = cicloide(t, a)
        println(io, circulo(X(px), Y(py), 2.4; relleno = ROJO, borde = "white", grosor = 0.6))
    end
    guardar_svg("cicloide.svg", ancho, alto, String(take!(io)))
end

figura_hipotrocoide()
figura_cicloide()
