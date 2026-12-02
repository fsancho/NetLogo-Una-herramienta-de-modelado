#=
figuras.jl — las figuras de «Una sola tortuga» que se generan en Julia (sustituyen a imágenes ajenas del original).

    julia Temas/Una_Sola_Tortuga/img/figuras.jl

Escribe, en esta carpeta:
  · aros.svg  Cinco aros entrelazados (tres arriba y dos abajo), como los dibujaría la tortuga con el procedimiento
              `circunferencia`: un solo color y trazo grueso (el ejercicio de dibujar los aros olímpicos).
  · triangulo_coseno.svg  Un triángulo con sus lados a, b, c y sus ángulos α, β, γ, cada ángulo opuesto a su lado
              (el ejercicio del teorema del coseno).
Sin paquetes: solo Julia base.
=#

const LETRA = "font-family=\"'Latin Modern Roman','CMU Serif','Times New Roman',serif\""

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

function figura_aros()
    r, grosor = 30.0, 6.0                                # (radio de cada aro y grosor del trazo)
    paso = 2.2r                                          # (distancia entre los centros de una fila)
    m = grosor + 4
    # Los centros: tres arriba y dos abajo, en los huecos de los de arriba y bajados algo menos de un radio
    centros = [(m + r + k * paso, m + r) for k in 0:2]
    append!(centros, [(m + r + paso / 2 + k * paso, m + r + 0.95r) for k in 0:1])
    io = IOBuffer()
    for (cx, cy) in centros
        println(io, """<circle cx="$(num(cx))" cy="$(num(cy))" r="$r" fill="none" stroke="rgb(40,40,40)" stroke-width="$grosor"/>""")
    end
    guardar_svg("aros.svg", 2r + 2paso + 2m, 2r + 0.95r + 2m, String(take!(io)))
end

# ── El triángulo del teorema del coseno ──────────────────────────────────────────────────────────────────────────────
unitario(v) = v ./ sqrt(sum(abs2, v))

"Una letra en cursiva con serifa, centrada en (x, y)."
letra(io, x, y, t; tamano = 15) =
    println(io, """<text x="$(num(x))" y="$(num(y + 0.33tamano))" font-size="$tamano" font-style="italic" text-anchor="middle" $LETRA>$t</text>""")

"""
El ángulo en el vértice `V` (entre los lados que van a `U` y a `W`): un arco de radio `ρ` y su letra, sobre la
bisectriz, algo más allá del arco (más lejos si el ángulo es agudo, para que quepa entre los lados).
"""
function angulo(io, V, U, W, nombre; ρ = 15.0)
    u, w = unitario(U .- V), unitario(W .- V)
    p, q = V .+ ρ .* u, V .+ ρ .* w
    giro = u[1] * w[2] - u[2] * w[1] > 0 ? 1 : 0         # (sentido del arco, con la y de la pantalla hacia abajo)
    println(io, """<path d="M$(num(p[1])),$(num(p[2])) A$ρ,$ρ 0 0 $giro $(num(q[1])),$(num(q[2]))" fill="none" stroke="black" stroke-width="0.8"/>""")
    θ = acos(clamp(sum(u .* w), -1, 1))
    d = max(ρ + 9, 8 / sin(θ / 2))
    letra(io, (V .+ d .* unitario(u .+ w))..., nombre)
end

"La letra de un lado: en su punto medio, desplazada hacia fuera del triángulo."
function lado(io, P, Q, centro, nombre; sep = 9.0)
    m = (P .+ Q) ./ 2
    n = unitario((-(Q[2] - P[2]), Q[1] - P[1]))          # (perpendicular al lado)
    sum(n .* (m .- centro)) < 0 && (n = .-n)             # (que apunte hacia fuera)
    letra(io, (m .+ sep .* n)..., nombre)
end

function figura_triangulo_coseno()
    # Los vértices (y hacia abajo): γ abajo a la izquierda, β a la derecha, α arriba. Cada lado se llama como el
    # ángulo opuesto: a = γβ (frente a α), b = γα (frente a β), c = αβ (frente a γ).
    A, B, C = (66.0, 14.0), (160.0, 76.0), (14.0, 100.0)  # (los vértices de α, β y γ)
    centro = (A .+ B .+ C) ./ 3
    io = IOBuffer()
    println(io, """<polygon points="$(join(("$(num(p[1])),$(num(p[2]))" for p in (A, B, C)), " "))" fill="none" stroke="black" stroke-width="1.4" stroke-linejoin="round"/>""")
    angulo(io, A, B, C, "α")
    angulo(io, B, C, A, "β")
    angulo(io, C, A, B, "γ")
    lado(io, C, B, centro, "a")
    lado(io, C, A, centro, "b")
    lado(io, A, B, centro, "c")
    guardar_svg("triangulo_coseno.svg", 176.0, 116.0, String(take!(io)))
end

if abspath(PROGRAM_FILE) == @__FILE__
    figura_aros()
    figura_triangulo_coseno()
end
