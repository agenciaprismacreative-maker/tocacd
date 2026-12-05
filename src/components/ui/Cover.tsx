import { memo, useState } from 'react';
import { capaGerada, capaTexto } from '@/lib/cover';
import { capaRender, useRender } from '@/lib/render';
import { coverUrl } from '@/sources';

interface Props {
  fileId?: string;
  nome: string;
  className?: string;
  tamanho?: number;
  alt?: string;
  /** Sem o nome escrito por cima (ex.: capa grande do player). */
  semTexto?: boolean;
}

/**
 * Capa com tamanho reservado e carregamento preguiçoso. Sem capa própria, usa um
 * render 3D da JR Design com o nome da pasta por cima (ou a capa gerada, se não
 * houver renders).
 */
export const Cover = memo(function Cover({ fileId, nome, className = '', tamanho, alt = '', semTexto = false }: Props) {
  const [falhou, setFalhou] = useState(false);
  const [carregou, setCarregou] = useState(false);
  const capas = useRender((s) => s.capas);
  const url = !falhou ? coverUrl(fileId) : undefined;
  const render = url ? undefined : capaRender(nome, capas);
  const estilo = tamanho ? { width: tamanho, height: tamanho } : undefined;
  return (
    <div className={`relative overflow-hidden bg-carbono-2 ${className}`} style={estilo}>
      {render ? (
        <>
          <img src={render} alt="" aria-hidden loading="lazy" decoding="async" crossOrigin="anonymous" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
          {!semTexto && <img src={capaTexto(nome)} alt={alt} draggable={false} className="absolute inset-0 h-full w-full" />}
        </>
      ) : (
        <img src={capaGerada(nome)} alt={url ? '' : alt} aria-hidden={!!url} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      )}
      {url && (
        <img
          src={url}
          alt={alt}
          loading="lazy"
          crossOrigin="anonymous"
          decoding="async"
          draggable={false}
          onLoad={() => setCarregou(true)}
          onError={() => setFalhou(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${carregou ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </div>
  );
});
