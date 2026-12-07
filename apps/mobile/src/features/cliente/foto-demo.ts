import { EVIDENCIAS_SEED } from '../../services/demo-seed';
import type { PostagemFeedSocial } from '../../types/feed';

// Mesma ordem de arquivos usada pelo script de carga do Parque das Águas.
const FOTOS_DEMO = [
  require('../../../../web/docs/WhatsApp Image 2026-10-19 at 14.27.53.jpeg'),
  require('../../../../web/docs/WhatsApp Image 2026-10-19 at 14.28.25.jpeg'),
  require('../../../../web/docs/WhatsApp Image 2026-10-19 at 14.28.26.jpeg'),
  require('../../../../web/docs/WhatsApp Image 2026-10-19 at 14.28.33(1).jpeg'),
  require('../../../../web/docs/WhatsApp Image 2026-10-19 at 14.28.33.jpeg'),
] as number[];
const FOTOS_FEED_DEMO = [
  require('../../../assets/feed/demo-obra-01.webp'),
  require('../../../assets/feed/demo-obra-02.webp'),
  require('../../../assets/feed/demo-obra-03.webp'),
  require('../../../assets/feed/demo-obra-04.webp'),
  require('../../../assets/feed/demo-obra-07.webp'),
  require('../../../assets/feed/demo-obra-08.webp'),
  require('../../../assets/feed/demo-obra-05.webp'),
  require('../../../assets/feed/demo-obra-06.webp'),
] as number[];

export function fotoDemo(post: Pick<PostagemFeedSocial, 'evidenciaId' | 'timestampCaptura' | 'imagemUrl'>): number | undefined {
  const indicePostDemo = post.evidenciaId - 901;
  if (post.imagemUrl.startsWith('demo-local://parque-das-aguas/') && indicePostDemo >= 0 && indicePostDemo < FOTOS_FEED_DEMO.length) {
    return FOTOS_FEED_DEMO[indicePostDemo];
  }
  const indice = EVIDENCIAS_SEED.findIndex((registro) =>
    registro.id === post.evidenciaId
    && Date.parse(registro.capturado_em) === post.timestampCaptura
    && post.imagemUrl.endsWith(registro.arquivo_url)
  );
  return FOTOS_DEMO[indice];
}
