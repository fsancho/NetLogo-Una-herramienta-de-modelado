#=
figuras.jl — las figuras de «Un paseo por NetLogo» que se generan en Julia (sustituyen a imágenes ajenas del original).

    julia Temas/Un_Paseo_por_NetLogo/img/figuras.jl

Escribe, en esta carpeta:
  · tortuga_cuadrado.svg  Los ocho pasos con los que la tortuga de Logo dibuja un cuadrado (forward 50, right 90, …):
                          una viñeta por orden, con la orden debajo.
Sin paquetes: solo Julia base.
=#

const MONO = "font-family=\"'Courier New','Latin Modern Mono',monospace\""

num(x) = string(round(x; digits = 2))

"Un SVG de `ancho`×`alto` puntos con el contenido dado; lo guarda junto a este fichero."
function guardar_svg(nombre, ancho, alto, contenido)
    f = joinpath(@__DIR__, nombre)
    write(f, """<svg xmlns="http://www.w3.org/2000/svg" width="$(num(ancho))pt" height="$(num(alto))pt" viewBox="0 0 $(num(ancho)) $(num(alto))">
    $contenido
    </svg>
    """)
    println("  ✓ ", nombre, " (", filesize(f) ÷ 1024, " KB)")
end

"""
    tortuga(io, x, y, rumbo)

Una tortuguita esquemática en `(x, y)` mirando hacia `rumbo` (en grados, como en Logo y NetLogo: 0 hacia arriba y
creciendo en el sentido de las agujas del reloj). Se dibuja mirando hacia arriba y se gira.
"""
function tortuga(io, x, y, rumbo)
    piel, concha = "rgb(95,140,80)", "rgb(55,95,50)"
    println(io, """<g transform="translate($(num(x)),$(num(y))) rotate($(num(rumbo))) scale(1.3)" stroke="rgb(30,50,30)" stroke-width="0.5">""")
    for (px, py) in ((-4.3, -3.2), (4.3, -3.2), (-4.3, 3.4), (4.3, 3.4))       # (las patas)
        println(io, """<ellipse cx="$px" cy="$py" rx="1.7" ry="1.3" fill="$piel"/>""")
    end
    println(io, """<path d="M0 5.2L-1 7.6L1 7.6Z" fill="$piel"/>""")             # (la cola)
    println(io, """<circle cx="0" cy="-6.6" r="2.3" fill="$piel"/>""")           # (la cabeza, hacia delante)
    println(io, """<ellipse cx="0" cy="0" rx="4.4" ry="5.6" fill="$concha"/>""")  # (el caparazón)
    println(io, """<path d="M-2.2 -2.6L2.2 -2.6L2.2 2.6L-2.2 2.6Z" fill="none" stroke="rgb(140,180,120)" stroke-width="0.5"/>""")
    println(io, "</g>")
end

function figura_tortuga_cuadrado()
    ordenes = repeat([("forward", 50), ("right", 90)], 4)
    lado = 34.0                                          # (los 50 pasos de la tortuga, en puntos del dibujo)
    ancho_v, alto_v = 72.0, 78.0                         # (cada viñeta)
    io = IOBuffer()
    # La tortuga empieza en la esquina de abajo a la izquierda, mirando hacia arriba, con el lápiz bajado
    x, y, rumbo = 0.0, 0.0, 0.0
    trazo = [(x, y)]
    for (k, (orden, valor)) in enumerate(ordenes)
        if orden == "forward"
            x, y = x + valor * sind(rumbo), y + valor * cosd(rumbo)
            push!(trazo, (x, y))
        else
            rumbo += valor
        end
        fila, columna = divrem(k - 1, 4)
        ox, oy = columna * ancho_v + (ancho_v - lado) / 2, fila * alto_v + 12 + lado   # (origen: abajo a la izquierda)
        X(px) = ox + px * lado / 50
        Y(py) = oy - py * lado / 50
        puntos = join(("$(num(X(px))),$(num(Y(py)))" for (px, py) in trazo), " ")
        println(io, """<polyline points="$puntos" fill="none" stroke="black" stroke-width="1.4" stroke-linejoin="miter" stroke-linecap="square"/>""")
        tortuga(io, X(x), Y(y), rumbo)
        println(io, """<text x="$(num(columna * ancho_v + ancho_v / 2))" y="$(num(oy + 22))" font-size="10.5" text-anchor="middle" $MONO>$orden $valor</text>""")
    end
    guardar_svg("tortuga_cuadrado.svg", 4ancho_v, 2alto_v, String(take!(io)))
end

if abspath(PROGRAM_FILE) == @__FILE__
    figura_tortuga_cuadrado()
end
