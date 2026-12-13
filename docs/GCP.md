# Límite entre la web y GCP

La web consume rutas relativas /api. No necesita claves, ID de proyecto ni SDK de Google Cloud. El valor opcional AURA_BACKEND se lee en vite.config.ts para el proxy local.

1. En un entorno autorizado configura [el adaptador de BigQuery del backend](https://github.com/alejandrozsh/Backend-de-plantilla/blob/main/docs/GCP.md).
2. Comprueba /api/health y /api/operations con datos enmascarados. La cabecera cambia de Simulación a BigQuery cuando el backend devuelve demo=false.
3. Si cambia el esquema, normalízalo primero en el backend. Contrasta src/domain/operations.ts con el resultado y prueba tipos, vencimientos, huso horario y límites.
4. Sirve /api y la interfaz bajo el mismo origen autenticado. Autoriza el departamento y limita las columnas en el servidor. El navegador recibe el conjunto de referencias del corte y permite exportarlo.
5. No envíes etiquetas, expedientes ni nombres de clientes a buscadores públicos. Deshabilita /api/web y los enlaces externos en entornos que restrinjan las salidas de red. Elimina el historial de demostración antes de cambiar de entorno.
