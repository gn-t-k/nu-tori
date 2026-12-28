// まだ置いていない秘密の値。wrangler.jsonc の secrets.required に書くと、無いときにデプロイが失敗するので、型だけここで足す
interface DeveloperWorkerEnv {
  EATING_OUT_STOP_KEY?: string | undefined;
  EATING_OUT_GROW_KEY?: string | undefined;
}
