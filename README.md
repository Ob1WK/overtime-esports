# Overtime Esports · versión local 0.13.4

### Torneos e inscripciones

Las tarjetas públicas muestran fecha y hora argentina, premio, precio por equipo y ocupación. La portada configurada desde el editor tiene prioridad sobre las fotos ilustrativas de mapas. La ficha muestra reglas, planteles y partidas disponibles.

Desde la ficha, el capitán inicia sesión, revisa los cinco titulares y confirma la reserva o el ingreso a la lista de espera. Una reserva no realiza un cobro. La organización sigue registrando el pago manualmente. Los equipos en espera no deben pagar hasta recibir un lugar. Las cuentas anteriores conservan la inscripción con carga manual de alias.

### Página de inicio

La portada reúne los próximos torneos, los resultados con fotos de mapas y las clasificaciones. Las tarjetas distinguen inscripción abierta, cupo completo y torneo en juego. El precio corresponde a la inscripción por equipo. Los datos salen de la API local.

La portada conserva las claves del editor. Los textos predeterminados se adaptan al cargar la página. Los cambios personalizados tienen prioridad. Para revisar el diseño, probá el inicio con una copa abierta, una completa y sin inscripciones disponibles.

### Auditoría multiusuario del 31/12/2026

Las inscripciones y los check-ins de equipos distintos pueden completarse al mismo tiempo. Cada veto comprueba el turno de su sala. Los cambios de reglamento o de configuración obligan a revisar la copa antes de inscribirse. Las solicitudes de pausa se conservan también para el primer equipo del listado.

Los accesos se procesan de a dos, con hasta 48 solicitudes en espera. Reiniciar el proceso cierra las sesiones en memoria. Los perfiles y las cuentas permanecen en SQLite.

Se probaron copas de 4 y 8 equipos en Edge con datos temporales, hasta 40 jugadores y una sesión de administración. Los resultados, la asignación de servidor y los movimientos de caja se cargaron manualmente. La prueba local no mide capacidad de producción. Para repetir las pruebas automáticas, ejecutá `node --test test.mjs`.

### Revisión del 31/12/2026

Se ajustó la portada de sponsors en celulares y el singular en los perfiles de jugadores. Para ejecutar las pruebas con datos temporales, usá node --test test.mjs. La integración con servidores de CS2 sigue pendiente.

## Administrar la web

En http://127.0.0.1:4317/panel#admin/0/content ingresá con la cuenta administradora. También podés entrar desde Administrar → Contenido.

1. En Portada elegí el torneo destacado, subí el banner horizontal y seleccioná qué secciones querés mostrar. Si no hay copas, creá una desde Resumen.
2. En Identidad configurá las imágenes de marca. En Sponsors y Novedades agregá, ordená u ocultá publicaciones. Desde Administrar → Contenido → Sponsors, agregá la marca, escribí el nombre y elegí el logo. También podés reutilizar imágenes ya subidas. Si no querés un enlace, dejá el campo de URL vacío. Las marcas visibles reemplazan los espacios de ejemplo al publicar. Las imágenes editoriales se optimizan como JPEG sobre fondo oscuro.
3. En Torneos asigná una portada a cada copa. Los cupos, premios y resultados se administran desde la copa, no desde los textos.
4. En Textos de inicio, Menú y pie, Enlaces y las secciones de cada página cambiá los textos públicos. Los enlaces compartidos en varias páginas se actualizan juntos.
5. El editor guarda el borrador automáticamente. Esperá a ver «Borrador guardado» antes de salir. Vista previa lo guarda y lo abre en otra pestaña. Publicar modifica la web de este servidor local. Para deshacer la última publicación, recuperá la versión anterior, revisala y volvé a publicar.
6. Fotos y logos permite retirar imágenes de usuarios. Esta acción es inmediata. Mantenimiento reemplaza la web pública con un aviso y deja operativos el panel y la API. No es un bloqueo de seguridad.

## Perfiles y estadísticas

En Mi perfil podés elegir país, editar biografía y subir, cambiar o quitar una foto pública opcional. Los capitanes pueden subir logo y portada desde Mi equipo. Los datos de perfil y las estadísticas dependen de la actividad registrada. Un guion indica que faltan datos.

Para explorar el diseño sin alterar tu base entrá en http://127.0.0.1:4317/inicio?demo=1. La exhibición se genera en memoria y no modifica inscripciones, rankings ni pagos. Salí mediante el enlace del aviso superior.

El ZIP incluye código y recursos. Conservá tu carpeta data al actualizar. No compartas la base ni las copias, que contienen datos privados y credenciales protegidas.
Aplicación local en español argentino. Necesitás Node.js con node:sqlite (probado con Node 26.15). No usa paquetes externos. No hace falta ejecutar npm install. No hay conexión a servicios de terceros.

## Probar en Windows

1. Extraé todo el ZIP. Abrí Iniciar.cmd o ejecutá `node server.mjs` desde la carpeta del proyecto.
2. Dejá la consola abierta. Abrí http://127.0.0.1:4317 en el navegador. Abrir index.html directamente no funciona.
3. Abrí Cuentas.cmd, elegí 1 y definí correo y contraseña del administrador una vez. Ingresá en Mi panel con esas credenciales. Para jugadores nuevos usá Crear cuenta en la web. Para vincular un perfil anterior elegí 2 en Cuentas.cmd y usá su correo. La opción 3 vincula un capitán anterior sin perfil a un correo nuevo. Solo el operador local debe ejecutar esta utilidad.
4. En Administrar elegí **Cargar copa de práctica**. Se crea una copa independiente con ocho equipos ya confirmados. La primera Open Cup vacía es un ejemplo con fecha fija.
5. Sorteá la copa. Abrí una partida y vetá como organización. Para practicar como capitán vinculá primero su alias (por ejemplo cap1) desde Cuentas.cmd.
6. Probá el chat desde ambas ventanas, enviá un ticket como capitán y respondelo como admin. La pantalla consulta cambios cada cuatro segundos cuando está visible y no estás editando. El chat es de los dos capitanes y la organización.
7. Vetá seis mapas. Como admin, cargá el marcador en el orden de equipos mostrado, por ejemplo 13 y 8. Se bloquea el resultado y el ganador avanza. Los tickets pendientes del partido bloquean la carga. Completá cuatro cuartos, dos semifinales y la final.
8. Consultá Jugadores para abrir perfiles por plantel y ver victorias y derrotas. Los datos son por torneo. No se atribuyen bajas ni estadísticas individuales sin fuente.
9. Al cerrar la consola se termina la sesión. Volvé a ingresar con correo y contraseña.

## Crear una copa desde cero

- Con admin, entrá en Administrar y elegí Crear torneo. Indicá fecha argentina, 4 u 8 equipos, inscripción y premio en pesos enteros. Se publica en el sitio local al guardar. El sorteo es manual salvo que actives la programación en la ficha.
- Para inscripciones nuevas creá el club desde el perfil de capitán e invitá al resto del plantel.
- En la ficha del torneo, admin registra el pago manualmente y el capitán marca Check-in. Si la inscripción es cero, solo hace falta check-in. Para liberar una reserva paga conciliá fuera de la web, revertí el registro y recién entonces da de baja. El registro no transfiere ni devuelve dinero.
- El sorteo exige todos los cupos confirmados. Antes de recibir la primera inscripción podés editar el torneo. No hay edición de marcadores cerrados ni eliminación de copas. Usá datos ficticios.

## Navegación de la versión 0.8

- Inicio destaca la inscripción abierta más próxima, muestra el premio, costo y cupos y da acceso a las salas activas o los últimos resultados. En una base nueva aparece una guía breve para competir.
- Torneos permite filtrar por próximos, en juego o finalizados. Cada tarjeta muestra ocupación, fecha y premio. El precio por equipo es el de lista.
- Partidas agrupa las salas abiertas y cerradas. Los capitanes también pueden consultar sus cruces. Cualquier visitante puede ver la información pública, abrir Planteles y entrar al perfil de cada titular. No hay transmisión en video, marcador en vivo de CS2 ni acceso público al chat.
- Cuadro y Jugadores permiten cambiar de torneo desde el selector superior. Deslizá el cuadro en pantallas pequeñas. El menú lateral se abre con el botón de la esquina superior izquierda y se cierra al elegir una sección, tocar afuera o presionar Escape.
- La campana indica tareas y avisos de la cuenta. Administrar reúne próximos torneos y tareas. En cada copa, la barra con el icono de ajustes agrupa edición, reglas, repetición y CSV según el estado de la inscripción.
- La actualización es visual y conserva la estructura de los datos de la versión 0.7. El ZIP se distribuye sin base de datos. Si querés conservar tus pruebas, hacé una copia y usá tu carpeta data con el servidor apagado. Al reiniciar recargá el navegador.

## Administrar el emprendimiento · versión 0.7

- Ingresá con admin. El Resumen muestra la actividad operativa, incluidas prácticas. Las pestañas de gestión aparecen arriba.
- Finanzas agrupa por el mes de cada torneo en hora argentina. No es un extracto bancario por fecha de transferencia. Se excluyen las copas de práctica. El saldo actual resta de lo cobrado los gastos vigentes y premios ya entregados. El saldo estimado resta además todos los premios pendientes, incluso de copas sin inscripciones. No suma importes por cobrar ni vuelve a restar descuentos. Elegí el mes y descargá un CSV separado por punto y coma.
- Participación compara con el mes calendario anterior. Cuenta inscripciones por copa, clubes permanentes únicos, clubes que volvieron tras participar en un mes anterior y partidas cerradas. Si no hay base comparable no calcula un porcentaje.
- Calendario → Gestionar → Repetir torneo genera de 1 a 12 copas independientes cada 7, 14 o 28 días. Indicá la primera fecha futura y elegí si querés programar los sorteos. Se copian reglas, precio y premio, sin planteles, pagos ni cupones. Incluso desde una práctica genera copas que cuentan para finanzas. No se repiten indefinidamente. Si existe un torneo con igual nombre y horario se rechaza el lote completo.
- En la ficha de una copa paga sin iniciar elegí Nuevo cupón. Ingresá un código de 3 a 20 caracteres, del 1 al 100 por ciento y el máximo de equipos. El capitán reserva, elige Usar cupón y recién después paga el saldo por fuera de Overtime. El descuento se redondea a pesos y no se acumula. Un 100 % habilita el check-in sin pago. Al desactivar un cupón se conservan los usos anteriores. Al retirar la inscripción se libera el uso. No se procesan cobros ni devoluciones.
- Comunidad permite buscar por correo, alias, equipo o sigla, abrir perfiles, revisar equipos y administrar sanciones. Soporte reúne los tickets de salas. Podés agregar mensajes, resolver y reabrir conservando la conversación. Las respuestas de soporte son privadas entre organización y autor del ticket.
- Registro muestra hasta 300 acciones administrativas recientes desde esta versión. Se guarda en la tabla audit de SQLite. No es un registro inmutable ni incluye lecturas, descargas locales o acciones previas a la actualización.
- Para actualizar, cerrá el servidor anterior, guardá una copia de data y usá la carpeta actualizada con su base local. Al abrir Iniciar.cmd se crea la tabla nueva. El ZIP no contiene datos de revisión ni credenciales.

## Ranking histórico · versión 0.6

- En Ranking alterná entre Jugadores, Equipos y Salón de campeones. Cada fila abre su historial. También podés entrar al historial desde Equipos. Los trofeos llevan al cuadro y cada resultado a la sala.
- Los equipos suman 10 puntos por victoria y 20 por título. El rating individual semanal e histórico usa los totales por ronda con topes de 35 puntos por bajas (1 por ronda), 35 por daño (120 ADR), 20 por supervivencia y 10 por MVP (1 cada 5 rondas). Solo cuentan partidas con estadísticas. El resultado no altera el rating.
- La semana comienza el lunes a las 00:00 de Argentina. Las prácticas se muestran separadas. El histórico requiere un perfil permanente.
- Los perfiles muestran medallas por debut, primera victoria, cinco victorias, campeón o cinco MVP de ronda. El listado de trofeos conserva la fecha programada de la copa.
- El administrador puede entrar desde el cuadro a una partida terminada y usar Cargar estadísticas. Ingresá los totales de los diez jugadores en el orden mostrado, con bajas, muertes, bajas por tiro a la cabeza, daño total y MVP de ronda. Revisalos antes de confirmar porque se admite una carga por partida. Los datos ingresados se muestran públicamente.
- K/D divide bajas por muertes. ADR divide daño acumulado por rondas y HS divide bajas por tiro a la cabeza por bajas totales. Si el divisor es cero se muestra un guion. Solo se agregan partidas con datos individuales. No se estiman valores faltantes. La fuente actual es manual, sin importador de MatchZy.
- La base de revisión con nombres y resultados ficticios no forma parte del ZIP. En una instalación nueva el ranking queda vacío hasta jugar con equipos permanentes.

## Perfiles y equipos · versión 0.4

1. Abrí Iniciar.cmd en la carpeta descomprimida. Si usás una versión anterior, cerrá su consola primero y conservá una copia de data. Los torneos anteriores mantienen su formato.
2. Usá Crear cuenta en Mi panel para registrar correo y contraseña. El perfil se genera automáticamente.
3. Entrá en Perfil, editá nickname y descripción, elegí un emblema o subí un avatar PNG o JPG de hasta 4 MB. El SteamID64 opcional se declara sin ingresar con Steam. No se verifica la propiedad. Solo vos y la organización ven ese dato y el correo.
4. En Equipos elegí Crear equipo. Definí nombre, sigla y emblema. Podés subir un logo. Generá un enlace y copialo. Abrilo en otra sesión privada de la misma máquina, iniciá con socio1@example.test y aceptá. El enlace vence en 24 horas, sirve una sola vez y se invalida si generás otro. Para sumar a cuatro compañeros repetí el proceso con un enlace nuevo por persona.
5. Hay un máximo de siete integrantes, con cinco titulares incluido el capitán. Para hacer un cambio, mandá primero un titular al banco y después ascendé a un suplente. Podés transferir la capitanía a otro titular. Las salidas quedan en el historial. Solo se admite un equipo activo por perfil.
6. El capitán inscribe a sus cinco titulares en la ficha de la copa. Queda guardada la alineación de ese día, independiente de cambios posteriores. Los privilegios en esa copa quedan en quien la inscribió. Las salas y el veto siguen reservados a los capitanes y al administrador.

## Competición y disciplina · versión 0.5

- Para probar rápido creá una copa de práctica nueva. Al sortear, cada sala arranca su reloj de 60 segundos. El servidor consume un turno por vencimiento y elige al azar entre los mapas disponibles. La pausa conserva el tiempo restante. Tras seis vetos el primer equipo elige CT o T y el otro recibe el lado opuesto. Si vence el reloj se sortea el lado. La actualización en pantalla puede tardar unos segundos. El servidor debe seguir encendido.
- Para una copa propia, antes de recibir inscripciones seleccioná Configurar reglamento en su ficha. Indicá siete mapas distintos separados por comas, duración de turno y ventana de check-in previa al inicio en hora argentina. Cero desactiva el temporizador correspondiente. Publicar las reglas habilita la elección de lado. Sin configurar se mantiene el formato anterior.
- El administrador puede corregir el check-in fuera de horario. Después del inicio previsto puede revisar ausencias de capitanes con perfil. En Equipos → Comunidad → Ver perfil también puede aplicar o revocar advertencias o suspensiones de 1, 7 o 30 días. Las sanciones quedan en el historial privado. Las suspensiones impiden crear equipos, aceptar invitaciones e inscribir nuevas alineaciones con el suspendido. No expulsan automáticamente a quienes ya están inscriptos. Los alias locales de práctica no son identidades verificadas.
- Desde Abrir ticket podés indicar un enlace HTTPS a evidencia. Se almacena como texto junto al reclamo, sin descargar archivos. No incluyas datos privados ni enlaces con credenciales. El administrador responde y resuelve.
- No hay conexión al servidor de juego ni servicio de verificación por correo.
- El archivo SQLite incluye perfiles, historial, imágenes y sanciones. Las copias contienen información privada. Evitá usar datos reales en el entorno de trabajo.

## Organización y caja · versión 0.3

1. Antes del torneo, abrí su ficha con admin. Elegí Programar sorteo si querés automatizarlo. Usá una fecha futura en hora argentina. Si editás el torneo la programación se desactiva y tenés que volver a activarla. El inicio manual sigue disponible.
2. Dejá el servidor encendido, con el reloj correcto y sin suspensión. Cada cinco segundos revisa las copas programadas. Desde la hora prevista y durante los siguientes 30 minutos sortea cuando todas las plazas tienen pago y check-in. Después queda en modo manual. No expulsa ausentes ni activa servidores de juego.
3. Si se llena la copa, los capitanes pueden anotarse en espera sin pagar. Se admite hasta otro cupo completo en espera. La posición se ve en Avisos. Si un equipo se baja antes del sorteo, entra el primero de la lista y debe confirmar su asistencia. En copas pagas debe registrar el pago con la organización. Una baja ya paga requiere conciliar y revertir el asiento antes de retirar al equipo. Tras el sorteo se cierra la lista.
4. En Caja del torneo, agregá los gastos de la copa en pesos enteros. Anular conserva el registro y lo excluye del cálculo. Para un servidor mensual anotá la parte asignada al torneo. El saldo descuenta el premio previsto y los gastos vigentes. No contempla impuestos ni cargos que no hayas cargado.
5. Con campeón confirmado y sin tickets abiertos, registrá la entrega del premio una sola vez, una vez realizada por fuera. Usá una referencia interna sin datos bancarios. Exportar CSV incluye el detalle de gastos y el saldo.
6. En Administrar elegí Crear copia o ejecutá Copia.cmd en Windows. El archivo SQLite queda en data/copias con fecha UTC y se verifica al crearlo. Hacelo antes y después de cada evento. Es una copia manual, sin cifrar, con chats y tickets. Guardala en un lugar privado y separado. No la subas al repositorio.
7. Para recuperar, cerrá Overtime. En una carpeta nueva del proyecto sin base previa, abrí una terminal y ejecutá `node backup.mjs restore "C:\ruta\copia.sqlite"`. Después abrí Iniciar.cmd. Si ya existe data/overtime.sqlite la restauración se cancela para protegerla. No restaures archivos de desconocidos.

## Funciones de la versión 0.2

- Si la versión anterior sigue abierta, cerrá su consola antes de iniciar esta versión. Recargá la pestaña. Las sesiones se reinician. Conservá tu carpeta data para continuar las copas existentes.
- En Administrar tenés el resumen de partidas, inscripciones pendientes de pago y tickets. Avisos muestra las tareas actuales según tu rol. El contador refleja tareas, no mensajes sin leer. En pantallas chicas deslizá la navegación horizontalmente.
- En la ficha de cada copa, Exportar CSV descarga inscripciones, pagos registrados, saldo y resultados. Abrilo con separador de punto y coma y codificación UTF-8. No es una copia restaurable.
- Desde la sala podés pausar el veto y la carga de resultados. El chat sigue disponible. La pausa es interna de Overtime y no ejecuta comandos de CS2.
- Para confirmar un marcador usá dos ventanas con las cuentas de los capitanes.
- Toda la información de las copas de práctica es ficticia. Los totales del panel incluyen prácticas. Para evitar mezclarlas con eventos propios, probá con una base separada.

## Alcance técnico

- server.mjs sirve archivos y API HTTP de mismo origen, solo en 127.0.0.1. GET /api devuelve el estado filtrado por sesión. POST /api ejecuta acciones validadas en el servidor. Sesiones en memoria de 12 horas.
- engine.mjs contiene las reglas, el armado del cuadro y la propagación de ganadores. La versión por copa protege frente a modificaciones obsoletas. Un único proceso es dueño de las escrituras.
- SQLite guarda cada torneo como un documento JSON en la tabla cups de data/overtime.sqlite, incluidos planteles, importes, conversaciones, tickets y resultados. No está cifrado. La copia de seguridad se hace con el servidor apagado. El ZIP y Git excluyen data. Para trasladar datos de prueba copiá data por separado únicamente si lo necesitás.
- public contiene HTML, CSS, JavaScript, el fondo y tres SVG de la identidad aportada con encuadres ajustados. No se incluye el archivo de fuente Haverbrooke. Mantené el repositorio privado hasta revisar los derechos de publicación.
- Ejecutá `node --test test.mjs` para probar el servidor con una base temporal, permisos, cuadro, resultados, reinicio y renderizado básico con DOM simulado. No sustituye una revisión visual en navegador.

## Antes de abrir al público

Entorno local de desarrollo. Protegé los archivos y las copias de la base. Contienen datos privados y hashes de contraseñas. Antes de publicar agregá HTTPS, verificación de correo, recuperación segura y controles de acceso de producción.

1. Preparar repositorio privado y verificar en casa con Node. Para continuar con Codex, abrir la carpeta y pedirle que lea este README y ejecute la prueba.
2. Separar almacenamiento y autenticación para desplegar la web en Cloudflare Workers y D1. Migrar a tablas relacionales, permisos por usuario, correo verificado, MFA de administración, límites de abuso y copias de seguridad. El servidor Node local no se despliega directamente como Worker.
3. Completar la verificación de SteamID dentro de CS2 sin login web de Steam, estadísticas verificadas y notificaciones persistentes. Hacer configurable el conjunto de mapas y definir tiempos, ausencias y revisión de resultados.
4. Probar en casa el agente para ServerARG, MatchZy, RCON y demos. Verificar compatibilidad y permisos del proveedor. No se instaló ningún agente. No se depende de Discord ni Ollama.
5. Probar todo con una copa gratuita. Antes de cobrar, resolver condiciones del torneo, autorizaciones, pagos, reembolsos y conciliación.
