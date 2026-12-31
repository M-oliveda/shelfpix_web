/**
 * The part of `swagger-ui-dist` Shelfpix uses. The package ships no types and
 * `@types/swagger-ui-dist` still describes v3, so this covers only the options we pass.
 */
declare module "swagger-ui-dist/swagger-ui-es-bundle.js" {
    export type SwaggerUiOptions = {
        domNode: HTMLElement;
        spec: Record<string, unknown>;
        deepLinking?: boolean;
        tryItOutEnabled?: boolean;
        /** `null` turns off the call to validator.swagger.io. */
        validatorUrl?: string | null;
        displayRequestDuration?: boolean;
        defaultModelsExpandDepth?: number;
        docExpansion?: "list" | "full" | "none";
        onComplete?: () => void;
    };

    export default function SwaggerUIBundle(options: SwaggerUiOptions): unknown;
}

declare module "swagger-ui-dist/swagger-ui.css";
