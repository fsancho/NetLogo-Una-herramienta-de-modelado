// El lenguaje NetLogo para highlight.js: los bloques «~~~~ netlogo» de las páginas, con color.
// (Lo registra el sistema: md/tema.js, «LENGUAJES DE CÓDIGO»; este fichero se carga con [web] scripts de libro.toml.)
// Las palabras de NetLogo llevan guiones («to-report», «patches-own», «in-radius»), así que el patrón de palabra los incluye.
(window.lenguajesCodigo ||= []).push({nombre: 'netlogo', definicion: function (hljs) {
    var PALABRA = /[A-Za-z_?!<>=*+\/.:-][A-Za-z0-9_?!<>=*+\/.:-]*/;
    var DECLARACIONES = 'to to-report end globals breed directed-link-breed undirected-link-breed turtles-own patches-own ' +
        'links-own extensions includes __includes';
    var CONTROL = 'ask ask-concurrent if ifelse ifelse-value while repeat loop foreach map filter reduce sort-by sort-on ' +
        'report stop let set run runresult carefully error with-local-randomness without-interruption every wait ' +
        'task n-values with of with-max with-min max-one-of min-one-of max-n-of min-n-of one-of n-of any? all? ' +
        'is-agent? is-agentset? is-boolean? is-list? is-number? is-string? is-turtle? is-patch? is-link? self myself ' +
        'other and or not xor true false nobody';
    var PRIMITIVAS = 'clear-all ca clear-turtles ct clear-patches cp clear-drawing cd clear-output clear-plot clear-all-plots ' +
        'reset-ticks tick tick-advance ticks setup go create-turtles crt create-ordered-turtles cro hatch sprout die ' +
        'forward fd back bk right rt left lt jump home setxy move-to face facexy towards towardsxy distance distancexy ' +
        'pen-down pd pen-up pu pen-erase pe stamp show-turtle st hide-turtle ht label label-color color pcolor shape ' +
        'size heading xcor ycor zcor pxcor pycor pzcor who breed hidden? pen-mode pen-size plabel plabel-color ' +
        'turtles patches links turtles-here turtles-at turtles-on patch-here patch-at patch-ahead patch-left-and-ahead ' +
        'patch-right-and-ahead patch neighbors neighbors4 in-radius in-cone at-points count turtle-set patch-set ' +
        'link-set create-link-with create-link-to create-link-from create-links-with create-links-to create-links-from ' +
        'link-neighbors in-link-neighbors out-link-neighbors my-links my-in-links my-out-links link-with end1 end2 ' +
        'link-length tie untie layout-circle layout-radial layout-spring layout-tutte diffuse diffuse4 nsum nsum4 ' +
        'random random-float random-normal random-exponential random-poisson random-gamma random-seed new-seed ' +
        'abs sqrt sin cos tan atan asin acos exp ln log mod remainder round floor ceiling int precision max min mean ' +
        'median sum variance standard-deviation first last but-first bf but-last bl butfirst butlast item fput lput ' +
        'list sentence se length empty? member? position remove remove-item remove-duplicates replace-item reverse ' +
        'shuffle sort sublist substring word modes up-to-n-of insert-item who-are-not range read-from-string word print show type write output-print ' +
        'output-show output-type user-message user-input user-one-of user-yes-or-no? user-directory user-file ' +
        'user-new-file mouse-down? mouse-xcor mouse-ycor mouse-inside? display no-display plot plotxy plot-pen-up ' +
        'plot-pen-down set-current-plot set-current-plot-pen set-plot-pen-color set-plot-x-range set-plot-y-range ' +
        'histogram set-histogram-num-bars file-open file-close file-close-all file-read file-read-line file-write ' +
        'file-print file-show file-type file-at-end? file-exists? file-delete import-world export-world import-pcolors ' +
        'import-pcolors-rgb import-drawing export-view export-interface export-plot export-all-plots export-output ' +
        'watch follow ride reset-perspective rp subject inspect stop-inspecting rgb hsb extract-rgb extract-hsb ' +
        'scale-color shade-of? approximate-rgb approximate-hsb base-colors resize-world world-width world-height ' +
        'min-pxcor max-pxcor min-pycor max-pycor min-pzcor max-pzcor tilt-up tilt-down roll-left roll-right pitch roll ' +
        'orbit-up orbit-down orbit-left orbit-right zoom setxyz towards-pitch distancexyz';
    var COLORES = 'black gray white red orange brown yellow green lime turquoise cyan sky blue violet magenta pink';
    return {
        name: 'NetLogo',
        aliases: ['nlogo'],
        case_insensitive: true,
        keywords: {
            $pattern: PALABRA,
            keyword: DECLARACIONES + ' ' + CONTROL,
            built_in: PRIMITIVAS,
            literal: COLORES
        },
        contains: [
            hljs.COMMENT(';', '$'),
            hljs.QUOTE_STRING_MODE,
            {className: 'number', begin: /(?<![A-Za-z0-9_?!-])-?\d+(\.\d+)?([eE]-?\d+)?(?![A-Za-z_?!-])/},
            // el nombre de un procedimiento tras «to» o «to-report»
            {begin: /\b(to|to-report)\s+/, end: /(?=[\s\[])/, excludeBegin: false, keywords: {keyword: 'to to-report'},
             contains: [{className: 'title', begin: /[^\s\[;]+/}]}
        ]
    };
}});
