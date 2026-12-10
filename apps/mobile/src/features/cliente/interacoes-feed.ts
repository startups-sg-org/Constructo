import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface Interacao {
  curtido?: boolean;
  comentarios?: string[];
}

type Interacoes = Record<string, Interacao>;

export function useInteracoesFeed(conta: string | undefined, obraId: number | undefined) {
  const chave = conta && obraId != null ? `@constructo:feed:${conta}:${obraId}` : null;
  const [dados, setDados] = useState<{ chave: string; interacoes: Interacoes } | null>(null);
  const [erro, setErro] = useState(false);
  const escritas = useRef(Promise.resolve());
  const atuais = useRef(dados);

  useEffect(() => {
    if (!chave) return;
    let ativo = true;
    setErro(false);
    escritas.current.then(() => AsyncStorage.getItem(chave)).then((valor) => {
      if (!ativo) return;
      const estado = { chave, interacoes: valor ? JSON.parse(valor) as Interacoes : {} };
      atuais.current = estado;
      setDados(estado);
    }).catch(() => {
      if (ativo) setErro(true);
    });
    return () => { ativo = false; };
  }, [chave]);

  function atualizar(id: string, alterar: (interacao: Interacao) => Interacao) {
    const estado = atuais.current;
    if (!chave || !estado || estado.chave !== chave) return;
    const novo = { chave, interacoes: {
      ...estado.interacoes,
      [id]: alterar(estado.interacoes[id] ?? {}),
    } };
    atuais.current = novo;
    setDados(novo);
    setErro(false);
    escritas.current = escritas.current.then(() =>
      AsyncStorage.setItem(chave, JSON.stringify(novo.interacoes))
    ).catch(() => {
      if (atuais.current?.chave === chave) setErro(true);
    });
  }

  return {
    interacoes: dados?.chave === chave ? dados?.interacoes : undefined,
    erro,
    alternarCurtida: (id: string) => atualizar(id, (anterior) => ({
      ...anterior, curtido: !anterior.curtido,
    })),
    adicionarComentario: (id: string, texto: string) => atualizar(id, (anterior) => ({
      ...anterior, comentarios: [...(anterior.comentarios ?? []), texto],
    })),
  };
}
