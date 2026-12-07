import type { CopyrightTermsDto } from './types.js';

export const COPYRIGHT_TERMS_VERSION = '1.0.0';

export const COPYRIGHT_TERMS_TITLE =
  'Termos de Direitos Autorais e Publicação na Comunidade AuraWall';

export const COPYRIGHT_TERMS_TEXT = `TERMOS DE DIREITOS AUTORAIS E LICENÇA DE COMPARTILHAMENTO (Versão ${COPYRIGHT_TERMS_VERSION})

Ao enviar qualquer arquivo de mídia (vídeo ou imagem animada/GIF), título, descrição ou tags para a galeria pública do AuraWall, você declara e concorda integralmente com as cláusulas abaixo:

1. TITULARIDADE E AUTORIZAÇÃO DE DIREITOS AUTORAIS
Você declara ser o criador original do conteúdo enviado OU possuir autorização expressa, válida e comprovável dos respectivos titulares de direitos autorais (como licenças Creative Commons compatíveis, domínio público ou cessão comercial) para reproduzir, exibir e distribuir publicamente este plano de fundo para outros usuários do aplicativo AuraWall.

2. CONTEÚDOS PROIBIDOS
É estritamente proibido enviar:
- Materiais protegidos por direitos autorais de terceiros sem autorização (filmes, séries, jogos, animes, clipes musicais, artes de outros criadores ou marcas registradas);
- Conteúdo sexualmente explícito (NSFW), violência extrema, discurso de ódio, assédio, ilegalidade ou malware;
- Conteúdo que viole privacidade ou direito de imagem de terceiros.

3. LICENÇA CONCEDIDA AO AURAWALL E AOS USUÁRIOS
Ao publicar na comunidade, você mantém seus direitos autorais originais e concede ao AuraWall uma licença mundial, gratuita, não exclusiva e revogável (mediante solicitação de remoção) para armazenar, gerar miniaturas, exibir e distribuir o arquivo aos demais usuários do aplicativo exclusivamente para uso pessoal como plano de fundo ou proteção de tela.

4. MODERAÇÃO, DENÚNCIAS E REMOÇÃO (DMCA / MARCO CIVIL)
O AuraWall disponibiliza um canal de denúncias diretamente no aplicativo. Conteúdos denunciados por violação de direitos autorais ou violação destes termos poderão ser ocultados preventivamente e removidos permanentemente sem aviso prévio.

5. RESPONSABILIDADE DO USUÁRIO
Você assume total responsabilidade civil e criminal pela veracidade desta declaração e por eventuais reclamações de terceiros decorrentes do conteúdo que publicou.`;

export function getCopyrightTerms(): CopyrightTermsDto {
  return {
    version: COPYRIGHT_TERMS_VERSION,
    title: COPYRIGHT_TERMS_TITLE,
    text: COPYRIGHT_TERMS_TEXT,
    updatedAt: '2026-11-25T00:00:00.000Z',
  };
}
