#=
figuras.jl — las figuras de «NetLogo 3D» que se generan en Julia.

    julia Temas/NetLogo_3D/img/figuras.jl

Escribe, en esta carpeta:
  · ejes_3d.svg  El sistema de coordenadas de NetLogo 3D: x hacia la derecha (rojo), y hacia arriba (verde) y z hacia
                 el observador (azul), con el origen (0,0,0) y el punto (5,3,7) con el camino de sus coordenadas
                 (figura «fig-ejes3D»). Proyección oblicua (caballera): x e y sin deformar, z en diagonal y acortado.
Sin paquetes: solo Julia.
=#

const LETRA = "font-family=\"'Latin Modern Roman','CMU Serif','Times New Roman',serif\""
const ROJO = "rgb(200,30,30)"
const VERDE = "rgb(30,140,40)"
const AZUL = "rgb(30,70,200)"
const GRIS = "rgb(110,110,110)"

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

function figura_ejes()
    e = 13.0                                             # (una unidad de x o de y: 13 puntos)
    k, φ = 0.35, deg2rad(35)                             # (z: acortado y en diagonal hacia abajo a la izquierda)
    ox, oy = 100.0, 112.0                                # (dónde cae el origen en el dibujo)
    # Proyección oblicua de (x, y, z) al plano del dibujo (la y del SVG crece hacia abajo)
    P(x, y, z) = (ox + e * (x - k * z * cos(φ)), oy - e * (y - k * z * sin(φ)))
    ancho, alto = 235.0, 172.0
    io = IOBuffer()
    linea(a, b; color, grosor = 0.8, extra = "") =
        println(io, """<line x1="$(num(a[1]))" y1="$(num(a[2]))" x2="$(num(b[1]))" y2="$(num(b[2]))" stroke="$color" stroke-width="$grosor" $extra/>""")
    texto(p, t; color = "black", tam = 10, ancla = "middle", estilo = "") =
        println(io, """<text x="$(num(p[1]))" y="$(num(p[2]))" font-size="$tam" fill="$color" text-anchor="$ancla" $estilo $LETRA>$t</text>""")
    # Puntas de flecha, una por color
    println(io, "<defs>")
    for (id, c) in (("pr", ROJO), ("pv", VERDE), ("pa", AZUL))
        println(io, """<marker id="$id" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="$c"/></marker>""")
    end
    println(io, "</defs>")
    # Una rejilla suave en el suelo (el plano y = 0), para que se vea la profundidad
    for x in 0:8
        linea(P(x, 0, 0), P(x, 0, 9); color = "rgb(225,225,225)", grosor = 0.5)
    end
    for z in 0:9
        linea(P(0, 0, z), P(8, 0, z); color = "rgb(225,225,225)", grosor = 0.5)
    end
    # Los ejes (sólo la parte positiva)
    linea(P(0, 0, 0), P(8.6, 0, 0); color = ROJO, grosor = 1.4, extra = "marker-end=\"url(#pr)\"")
    linea(P(0, 0, 0), P(0, 7.4, 0); color = VERDE, grosor = 1.4, extra = "marker-end=\"url(#pv)\"")
    linea(P(0, 0, 0), P(0, 0, 11); color = AZUL, grosor = 1.4, extra = "marker-end=\"url(#pa)\"")
    texto(P(9.1, 0, 0) .+ (4, 4), "x"; color = ROJO, tam = 13, estilo = "font-style=\"italic\"")
    texto(P(0, 7.9, 0) .+ (0, -2), "y"; color = VERDE, tam = 13, estilo = "font-style=\"italic\"")
    texto(P(0, 0, 11.6) .+ (-4, 8), "z"; color = AZUL, tam = 13, estilo = "font-style=\"italic\"")
    # El camino de las coordenadas del punto (5, 3, 7): 5 en x, 7 en z y 3 en y
    discontinua = "stroke-dasharray=\"3,2\""
    linea(P(5, 0, 0), P(5, 0, 7); color = GRIS, grosor = 0.9, extra = discontinua)
    linea(P(0, 0, 7), P(5, 0, 7); color = GRIS, grosor = 0.9, extra = discontinua)
    linea(P(5, 0, 7), P(5, 3, 7); color = GRIS, grosor = 0.9, extra = discontinua)
    linea(P(5, 0, 0) .+ (0, -3), P(5, 0, 0) .+ (0, 3); color = GRIS, grosor = 0.9)       # (una marca en x = 5)
    texto(P(5, 0, 0) .+ (3, -3), "5"; color = GRIS, tam = 9, ancla = "start")
    texto(P(5, 0, 3.5) .+ (8, 7), "7"; color = GRIS, tam = 9)
    texto(P(5, 2.3, 7) .+ (4, 3), "3"; color = GRIS, tam = 9, ancla = "start")
    # El origen y el punto
    o, p = P(0, 0, 0), P(5, 3, 7)
    println(io, """<circle cx="$(num(o[1]))" cy="$(num(o[2]))" r="2" fill="white" stroke="black" stroke-width="0.8"/>""")
    println(io, """<circle cx="$(num(p[1]))" cy="$(num(p[2]))" r="3.2" fill="black"/>""")
    coordenadas(q, a, b, c; ancla) = texto(q, """(<tspan fill="$ROJO">$a</tspan>, <tspan fill="$VERDE">$b</tspan>, <tspan fill="$AZUL">$c</tspan>)"""; tam = 10, ancla)
    coordenadas(o .+ (-4, -5), 0, 0, 0; ancla = "end")
    coordenadas(p .+ (0, -7), 5, 3, 7; ancla = "middle")
    guardar_svg("ejes_3d.svg", ancho, alto, String(take!(io)))
end

figura_ejes()
