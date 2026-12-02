#=
figuras.jl — las figuras de «Familiarizándonos» que se generan en Julia (sustituyen a imágenes ajenas del original).

    julia Temas/Familiarizandonos/img/figuras.jl

Escribe, en esta carpeta:
  · toro.svg  Un toro dibujado como una malla gris de cuadriláteros, visto un poco desde arriba: la forma que tiene el
              mundo de NetLogo cuando se identifican los bordes opuestos (va en fila con la captura `image10.png`).
Sin paquetes: solo Julia base.
=#

num(x) = string(round(x; digits = 2))
rgb(r, g, b) = "rgb($(round(Int, r)),$(round(Int, g)),$(round(Int, b)))"
normalizar(v) = v ./ sqrt(sum(abs2, v))
cross3(a, b) = (a[2] * b[3] - a[3] * b[2], a[3] * b[1] - a[1] * b[3], a[1] * b[2] - a[2] * b[1])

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
    dibujar_superficie(io, f, us, vs, centro, tam; azimut, elevacion, color)

Dibuja la superficie paramétrica `f(u, v) -> (x, y, z)` como una malla de cuadriláteros, proyectada en vista
ortogonal desde la dirección dada y ajustada a un cuadrado de lado `tam` alrededor de `centro`. Algoritmo del pintor:
los cuadriláteros se dibujan de atrás adelante, cada uno con el tono que le da una luz (por las dos caras). Si la superficie es `cerrada`, solo se dibujan las caras
que nos miran, iluminadas por fuera (`orientacion = ±1`, según el sentido de la parametrización).
(La misma idea que en las figuras de «Proyectos».)
"""
function dibujar_superficie(io, f, us, vs, centro, tam; azimut = 0.6, elevacion = 0.5, color = (175, 200, 230),
                            cerrada = false, orientacion = 1)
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
    luz = normalizar((-0.35, 0.5, -0.8))                 # (desde arriba, a la izquierda y por delante)
    caras = []
    for i in 1:length(us)-1, j in 1:length(vs)-1
        a, b, c, d = P[i, j], P[i+1, j], P[i+1, j+1], P[i, j+1]
        n = normalizar(Tuple(cross3(c .- a, d .- b)) .+ 1e-12)
        if cerrada                                       # (superficie cerrada: la normal apunta hacia fuera)
            n = orientacion .* n
            n[3] > 0 && continue                         # (cara de espaldas: no se ve, no se dibuja)
            brillo = 0.3 + 0.7 * max(0.0, sum(n .* luz))
        else
            brillo = 0.45 + 0.55 * abs(sum(n .* luz))
        end
        profundidad = (a[3] + b[3] + c[3] + d[3]) / 4
        push!(caras, (profundidad, (a, b, c, d), brillo))
    end
    sort!(caras; by = c -> -c[1])                        # (primero las más lejanas)
    for (_, esquinas, brillo) in caras
        pts = join(("$(round(S(q)[1]; digits = 1)),$(round(S(q)[2]; digits = 1))" for q in esquinas), " ")
        relleno = rgb((brillo .* color)...)
        println(io, """<polygon points="$pts" fill="$relleno" stroke="rgb(40,40,40)" stroke-width="0.3" stroke-linejoin="round"/>""")
    end
end

"El toro: un círculo de radio `r` que gira alrededor de un eje a distancia `R`."
toro(u, v; R = 2.0, r = 0.85) = ((R + r * cos(v)) * cos(u), (R + r * cos(v)) * sin(u), r * sin(v))

function figura_toro()
    ancho, alto = 200.0, 150.0
    io = IOBuffer()
    # 40 cuadriláteros alrededor del eje y 20 alrededor del tubo; elevación negativa: lo vemos desde arriba
    dibujar_superficie(io, toro, range(0, 2π; length = 41), range(0, 2π; length = 21), (ancho / 2, alto / 2), 186.0;
                       azimut = 0.3, elevacion = -0.6, color = (240, 240, 240), cerrada = true)
    guardar_svg("toro.svg", ancho, alto, String(take!(io)))
end

if abspath(PROGRAM_FILE) == @__FILE__
    figura_toro()
end
