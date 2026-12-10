import {
  createBrowserRouter,
  Navigate,
  redirect,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
  type RouteObject,
} from "react-router-dom";

import FeedbackNavegacao from "../componentes/FeedbackNavegacao/FeedbackNavegacao";
import AdminLayout from "../layouts/AdminLayout/AdminLayout";
import AuthLayout from "../layouts/AuthLayout/AuthLayout";
import PublicLayout from "../layouts/PublicLayout/PublicLayout";
import FormularioEmpreendimento from "../modulos/empreendimentos/componentes/FormularioEmpreendimento";
import FormularioEdicaoEmpreendimento from "../modulos/empreendimentos/componentes/FormularioEdicaoEmpreendimento";
import DetalhesEmpreendimento from "../modulos/empreendimentos/componentes/DetalhesEmpreendimento";
import LayoutEmpreendimentos from "../modulos/empreendimentos/componentes/LayoutEmpreendimentos";
import ContratosEmpreendimento from "../modulos/empreendimentos/componentes/ContratosEmpreendimento";
import DossieBoletimMedicao from "../modulos/empreendimentos/componentes/dossie/DossieBoletimMedicao";
import FinanceiroEmpreendimento from "../modulos/empreendimentos/componentes/FinanceiroEmpreendimento";
import MedicoesEmpreendimento from "../modulos/empreendimentos/componentes/MedicoesEmpreendimento";
import StructureManagementPage from "../modulos/empreendimentos/componentes/StructureManagementPage";
import TaxonomyEditor from "../modulos/empreendimentos/componentes/TaxonomyEditor";
import ProtocolEditor from "../modulos/evidencias/componentes/ProtocolEditor/ProtocolEditor";
import ProtocolList from "../modulos/evidencias/componentes/ProtocolEditor/ProtocolList";
import { carregarProtocoloEditor } from "../features/evidencias/protocolos.loader";
import { alterarProtocoloEditor } from "../features/evidencias/protocolos.action";
import ListaEmpreendimentos from "../modulos/empreendimentos/componentes/ListaEmpreendimentos";
import ProtocolEditorLegado from "../modulos/protocolos/componentes/ProtocolEditor";
import EvidenceCapturePage from "../modulos/protocolos/componentes/EvidenceCapturePage";
import Formulario from "../modulos/usuarios/componentes/Formulario";
import ListaUsuarios from "../modulos/usuarios/componentes/ListaUsuarios";
import EvidenceGallery from "../modulos/evidencias/componentes/EvidenceGallery";
import ErroRota, { PaginaNaoEncontrada } from "../pages/ErroRota/ErroRota";
import Home from "../pages/Home/Home";
import Login from "../pages/Login/Login";
import PaginaPainel from "../pages/Painel/PaginaPainel";
import ResumoPainel from "../pages/Painel/ResumoPainel";
import { exigirAcessoAoPainel } from "../features/auth/auth.loader";
import { cadastrarEmpreendimento, cadastrarLocalRaiz, editarEmpreendimento } from "../features/empreendimentos/empreendimentos.action";
import { carregarEmpreendimento, carregarEmpreendimentos, carregarEstruturaFisica } from "../features/empreendimentos/empreendimentos.loader";
import { carregarTaxonomia } from "../features/empreendimentos/taxonomia.loader";
import { alterarTaxonomia } from "../features/empreendimentos/taxonomia.action";
import { redirecionarUsuarioAutenticado } from "../features/auth/login.loader";
import { carregarResumoPainel } from "../features/usuarios/resumoPainel.loader";
import { carregarUsuarios } from "../features/usuarios/usuarios.loader";
import { executarAcaoAdministrativa } from "../features/auth/logout.action";
import { cadastrarUsuario } from "../features/usuarios/cadastro.action";
import { autenticarUsuario } from "../features/auth/auth.action";
import { alterarProtocolo } from "../features/protocolos/protocolos.action";
import { carregarEditorProtocolos } from "../features/protocolos/protocolos.loader";
import { adicionarEvidencia } from "../features/protocolos/evidencias.action";
import { carregarChecklistEvidencias } from "../features/protocolos/evidencias.loader";
import { alterarUsuario } from "../features/usuarios/usuarios.action";
import {
  carregarContratosEmpreendimento,
  carregarDossieBoletim,
} from "../features/contratos/contratos.loader";
import { carregarFinanceiroEmpreendimento } from "../features/financeiro/financeiro.loader";
import { carregarMedicoesEmpreendimento } from "../features/evidencias/medicoes.loader";

async function carregarUsuariosComoAdmin(args: LoaderFunctionArgs) {
  await exigirAcessoAoPainel(args);
  return carregarUsuarios(args);
}

async function alterarUsuarioComoAdmin(args: ActionFunctionArgs) {
  await exigirAcessoAoPainel(args);
  return alterarUsuario(args);
}

async function carregarEditorProtocoloAutenticado(args: LoaderFunctionArgs) {
  await exigirAcessoAoPainel(args);
  return carregarProtocoloEditor(args);
}

async function alterarEditorProtocoloAutenticado(args: ActionFunctionArgs) {
  await exigirAcessoAoPainel(args);
  return alterarProtocoloEditor(args);
}
export const rotas: RouteObject[] = [
  {
    element: <PublicLayout />,
    errorElement: <ErroRota />,
    children: [{ index: true, element: <Home /> }],
  },
  {
    element: <AuthLayout />,
    errorElement: <ErroRota />,
    children: [
      { path: "cadastro", action: cadastrarUsuario, element: <Formulario /> },
      {
        path: "login",
        loader: redirecionarUsuarioAutenticado,
        action: autenticarUsuario,
        element: <Login />,
      },
    ],
  },
  {
    id: "admin-autenticado",
    loader: exigirAcessoAoPainel,
    errorElement: <ErroRota />,
    children: [
      {
        path: "admin",
        action: executarAcaoAdministrativa,
        element: <AdminLayout />,
        children: [
          {
            index: true,
            loader: carregarResumoPainel,
            element: (
              <PaginaPainel
                titulo="Painel Administrativo"
                subtitulo="Visão geral do seu painel Constructo."
              >
                <ResumoPainel />
              </PaginaPainel>
            ),
          },
          {
            path: "usuarios",
            loader: carregarUsuariosComoAdmin,
            action: alterarUsuarioComoAdmin,
            element: (
              <PaginaPainel
                titulo="Usuários"
                subtitulo="Gerencie os usuários cadastrados no sistema."
              >
                <ListaUsuarios />
              </PaginaPainel>
            ),
          },
          {
            path: "obras",
            loader: carregarEmpreendimentos,
            element: (
              <PaginaPainel
                titulo=""
                subtitulo=""
                className="pagina-painel--larga"
              >
                <ListaEmpreendimentos />
              </PaginaPainel>
            ),
          },
          {
            path: "empreendimentos/novo",
            action: cadastrarEmpreendimento,
            element: (
              <PaginaPainel
                titulo=""
                subtitulo=""
                className="pagina-painel--larga"
              >
                <FormularioEmpreendimento />
              </PaginaPainel>
            ),
          },
          {
            path: "empreendimentos/:empreendimentoId",
            id: "empreendimento",
            loader: carregarEmpreendimento,
            errorElement: <ErroRota />,
            element: <LayoutEmpreendimentos />,
            children: [
              {
                index: true,
                element: (
                  <PaginaPainel
                    titulo=""
                    subtitulo=""
                  >
                    <DetalhesEmpreendimento />
                  </PaginaPainel>
                ),
              },
              {
                path: "editar",
                loader: carregarEmpreendimento,
                action: editarEmpreendimento,
                element: (
                  <PaginaPainel
                    titulo="Editar empreendimento"
                    subtitulo="Atualize os dados gerais sem alterar a estrutura física da obra."
                  >
                    <FormularioEdicaoEmpreendimento />
                  </PaginaPainel>
                ),
              },
              {
                path: "estrutura",
                loader: carregarEstruturaFisica,
                action: cadastrarLocalRaiz,
                element: (
                  <PaginaPainel
                    titulo=""
                    subtitulo=""
                  >
                    <StructureManagementPage />
                  </PaginaPainel>
                ),
              },
              {
                path: "taxonomia",
                loader: carregarTaxonomia,
                action: alterarTaxonomia,
                element: (
                  <PaginaPainel
                    titulo=""
                    subtitulo=""
                  >
                    <TaxonomyEditor />
                  </PaginaPainel>
                ),
              },
              ...["novo", ":protocoloId"].map((destino): RouteObject => ({
                path: `taxonomia/marcos/:marcoId/protocolos/${destino}`,
                loader: carregarEditorProtocoloAutenticado,
                action: alterarEditorProtocoloAutenticado,
                element: (
                  <PaginaPainel
                    titulo=""
                    subtitulo=""
                  >
                    <ProtocolEditor />
                  </PaginaPainel>
                ),
              })),
              {
                path: "taxonomia/marcos/:marcoId/protocolos",
                loader: carregarEditorProtocoloAutenticado,
                element: <PaginaPainel titulo="" subtitulo=""><ProtocolList /></PaginaPainel>,
              },
              {
                path: "contratos",
                loader: carregarContratosEmpreendimento,
                element: (
                  <PaginaPainel titulo="Contratos" subtitulo="Contratos vinculados a este empreendimento.">
                    <ContratosEmpreendimento />
                  </PaginaPainel>
                ),
              },
              {
                path: "contratos/:contratoId/medicoes/:boletimId",
                loader: carregarDossieBoletim,
                element: (
                  <PaginaPainel titulo="" subtitulo="">
                    <DossieBoletimMedicao />
                  </PaginaPainel>
                ),
              },
              {
                path: "financeiro",
                loader: carregarFinanceiroEmpreendimento,
                element: (
                  <PaginaPainel titulo="" subtitulo="">
                    <FinanceiroEmpreendimento />
                  </PaginaPainel>
                ),
              },
              {
                path: "medicoes",
                loader: carregarMedicoesEmpreendimento,
                element: (
                  <PaginaPainel titulo="" subtitulo="">
                    <MedicoesEmpreendimento />
                  </PaginaPainel>
                ),
              },
              {
                path: "documentos",
                element: (
                  <PaginaPainel titulo="" subtitulo="">
                    <EvidenceGallery />
                  </PaginaPainel>
                ),
              },
            ],
          },
          {
            path: "empreendimentos/:empreendimentoId/evidencias",
            loader: ({ params, request }: LoaderFunctionArgs) => {
              const url = new URL(request.url);
              const destino = params.empreendimentoId
                ? `/admin/empreendimentos/${params.empreendimentoId}/documentos${url.search}${url.hash}`
                : "/admin/obras";
              return redirect(destino);
            },
          },
          {
            path: "empreendimentos/:empreendimentoId/progressos/:progressoId/evidencias",
            loader: carregarChecklistEvidencias,
            action: adicionarEvidencia,
            element: (
              <PaginaPainel
                titulo="Checklist de evidências"
                subtitulo="Registre as evidências pendentes antes de concluir o marco."
              >
                <EvidenceCapturePage />
              </PaginaPainel>
            ),
          },
          {
            path: "protocolos/:protocoloId?",
            loader: carregarEditorProtocolos,
            action: alterarProtocolo,
            element: (
              <PaginaPainel
                titulo="Protocolos de evidências"
                subtitulo="Padronize os registros exigidos para a conclusão dos marcos."
              >
                <ProtocolEditorLegado />
              </PaginaPainel>
            ),
          },
          {
            path: "contratos",
            element: (
              <Navigate
                to="/admin/obras"
                state={{ avisoContratos: true }}
                replace
              />
            ),
          },
          {
            path: "perfil",
            element: <Navigate to="/admin" replace />,
          },
        ],
      },
    ],
  },
  { path: "*", element: <PaginaNaoEncontrada /> },
];

export const rotasAplicacao: RouteObject[] = [
  {
    element: <FeedbackNavegacao />,
    children: rotas,
  },
];

export const router = createBrowserRouter(rotasAplicacao);
