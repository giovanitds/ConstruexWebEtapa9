(() => {
  const SESSION_KEY = "construex_web_session_v1";
  const LIMITE_ESTOQUE_BAIXO = 5;

  let carrinhoAtual = [];

  function carregarSessao() {
    try {
      const salvo = sessionStorage.getItem(SESSION_KEY);
      if (!salvo) {
        return { usuario: "Giovani", perfil: "Gerente" };
      }
      return JSON.parse(salvo);
    } catch {
      return { usuario: "Giovani", perfil: "Gerente" };
    }
  }

  function salvarSessao(sessao) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessao));
  }

  async function apiFetch(url, opcoes = {}) {
    const config = {
      headers: {
        "Content-Type": "application/json",
        ...(opcoes.headers || {})
      },
      ...opcoes
    };

    const resposta = await fetch(url, config);
    if (!resposta.ok) {
      let detalhe = `Erro HTTP ${resposta.status}`;
      try {
        const texto = await resposta.text();
        if (texto) detalhe = texto;
      } catch {
        // ignora falha ao ler corpo de erro
      }
      throw new Error(detalhe);
    }

    if (resposta.status === 204) {
      return null;
    }
    return resposta.json();
  }

  function mostrarFeedback(elementoId, mensagem, tipo = "error") {
    const el = document.getElementById(elementoId);
    if (!el) return;
    el.textContent = mensagem;
    el.className = `feedback-msg show ${tipo}`;
  }

  function limparFeedback(elementoId) {
    const el = document.getElementById(elementoId);
    if (!el) return;
    el.textContent = "";
    el.className = "feedback-msg";
  }

  function precisaReposicao(quantidade) {
    return Number(quantidade) < LIMITE_ESTOQUE_BAIXO;
  }

  function aplicarInfoSessao(sessao) {
    const elPerfil = document.getElementById("perfilAtual");
    const elUsuario = document.getElementById("usuarioAtual");
    const perfilTexto =
      sessao.perfil === "Gerente" ? "Gerente" : "Funcionário";

    if (elPerfil) elPerfil.textContent = `Perfil: ${perfilTexto}`;
    if (elUsuario) elUsuario.textContent = `Usuário: ${sessao.usuario}`;
  }

  function aplicarRestricaoPerfil(sessao, elementoFormId, avisoId) {
    const permitido = ValidacoesConstruex.podeGerenciarCadastros(
      sessao.perfil
    );
    const form = document.getElementById(elementoFormId);
    const aviso = document.getElementById(avisoId);

    if (!permitido) {
      if (form) {
        form.querySelectorAll("input, button, select").forEach((campo) => {
          campo.disabled = true;
        });
      }
      if (aviso) {
        aviso.textContent =
          "Perfil Funcionário: visualização habilitada. Cadastros e reposições exigem perfil Gerente.";
        aviso.classList.add("show");
      }
    }
  }

  /* ================= LOGIN ================= */
  function initLogin(sessao) {
    const form = document.getElementById("formLogin");
    if (!form) return;

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      limparFeedback("loginFeedback");

      const usuarioInput = document.getElementById("usuario").value;
      const senhaInput = document.getElementById("senha").value;
      const perfilInput = document.getElementById("perfil").value;

      const valUsuario = ValidacoesConstruex.validarTextoObrigatorio(
        usuarioInput,
        "Usuário"
      );
      if (!valUsuario.valido) {
        mostrarFeedback("loginFeedback", valUsuario.mensagem, "error");
        return;
      }

      const valSenha = ValidacoesConstruex.validarTextoObrigatorio(
        senhaInput,
        "Senha"
      );
      if (!valSenha.valido) {
        mostrarFeedback("loginFeedback", valSenha.mensagem, "error");
        return;
      }

      const novaSessao = {
        ...sessao,
        usuario: valUsuario.valor,
        perfil: perfilInput
      };
      salvarSessao(novaSessao);
      window.location.href = "dashboard.html";
    });
  }

  /* ================= DASHBOARD ================= */
  async function initDashboard() {
    const elFat = document.getElementById("kpiFaturamento");
    const elVendas = document.getElementById("kpiVendas");
    const elClientes = document.getElementById("kpiClientes");
    const elAlertas = document.getElementById("kpiAlertas");
    const tbody = document.getElementById("tabelaAlertasBody");

    try {
      const [vendas, produtos, clientes] = await Promise.all([
        apiFetch("/api/vendas"),
        apiFetch("/api/produtos"),
        apiFetch("/api/clientes")
      ]);

      const faturamentoTotal = (vendas || []).reduce(
        (acc, venda) => acc + Number(venda.valorTotal ?? venda.total ?? 0),
        0
      );
      const produtosBaixos = (produtos || []).filter((p) =>
        precisaReposicao(p.quantidadeEstoque ?? p.quantidade ?? 0)
      );

      if (elFat) {
        elFat.textContent = ValidacoesConstruex.formatarMoeda(faturamentoTotal);
      }
      if (elVendas) elVendas.textContent = String((vendas || []).length);
      if (elClientes) elClientes.textContent = String((clientes || []).length);
      if (elAlertas) elAlertas.textContent = String(produtosBaixos.length);

      if (tbody) {
        if (produtosBaixos.length === 0) {
          tbody.innerHTML =
            '<tr><td colspan="5">Nenhum produto abaixo de 5 unidades no momento.</td></tr>';
        } else {
          tbody.innerHTML = produtosBaixos
            .map((prod) => {
              const preco = prod.precoUnitario ?? prod.preco ?? 0;
              const qtd = prod.quantidadeEstoque ?? prod.quantidade ?? 0;
              return `
              <tr>
                <td>${prod.codigo}</td>
                <td>${prod.nome}</td>
                <td>${ValidacoesConstruex.formatarMoeda(preco)}</td>
                <td><strong>${qtd}</strong></td>
                <td><span class="badge badge-low">Estoque Baixo (&lt; 5)</span></td>
              </tr>
            `;
            })
            .join("");
        }
      }
    } catch (err) {
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="5">Erro ao carregar indicadores: ${err.message}</td></tr>`;
      }
    }
  }

  /* ================= CLIENTES ================= */
  function renderClientes(clientes) {
    const tbody = document.getElementById("tabelaClientesBody");
    if (!tbody) return;

    if (!clientes || clientes.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="3">Nenhum cliente cadastrado.</td></tr>';
      return;
    }

    tbody.innerHTML = clientes
      .map(
        (cli) => `
      <tr>
        <td>${cli.nome}</td>
        <td>${ValidacoesConstruex.formatarDocumento(cli.cpfCnpj ?? cli.documento)}</td>
        <td>${cli.telefone || "-"}</td>
      </tr>
    `
      )
      .join("");
  }

  async function initClientes(sessao) {
    aplicarRestricaoPerfil(sessao, "formCliente", "permissaoAviso");

    try {
      const clientes = await apiFetch("/api/clientes");
      renderClientes(clientes);
    } catch (err) {
      mostrarFeedback(
        "clienteFeedback",
        `Erro ao carregar clientes: ${err.message}`,
        "error"
      );
    }

    const form = document.getElementById("formCliente");
    if (!form) return;

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      limparFeedback("clienteFeedback");

      if (!ValidacoesConstruex.podeGerenciarCadastros(sessao.perfil)) {
        mostrarFeedback(
          "clienteFeedback",
          "Apenas usuários com perfil Gerente podem cadastrar clientes.",
          "error"
        );
        return;
      }

      const nomeRaw = document.getElementById("nomeCliente").value;
      const docRaw = document.getElementById("documentoCliente").value;
      const telRaw = document.getElementById("telefoneCliente").value;

      const valNome = ValidacoesConstruex.validarNomeSemNumeros(nomeRaw);
      if (!valNome.valido) {
        mostrarFeedback("clienteFeedback", valNome.mensagem, "error");
        return;
      }

      const valDoc = ValidacoesConstruex.validarCpfCnpj(docRaw);
      if (!valDoc.valido) {
        mostrarFeedback("clienteFeedback", valDoc.mensagem, "error");
        return;
      }

      const valTel = ValidacoesConstruex.validarTextoObrigatorio(
        telRaw,
        "Telefone"
      );
      if (!valTel.valido) {
        mostrarFeedback("clienteFeedback", valTel.mensagem, "error");
        return;
      }

      try {
        await apiFetch("/api/clientes", {
          method: "POST",
          body: JSON.stringify({
            nome: valNome.valor,
            cpfCnpj: valDoc.valor,
            telefone: valTel.valor,
            ativo: true
          })
        });

        const clientesAtualizados = await apiFetch("/api/clientes");
        renderClientes(clientesAtualizados);
        form.reset();
        mostrarFeedback(
          "clienteFeedback",
          "Cliente cadastrado com sucesso!",
          "success"
        );
      } catch (err) {
        mostrarFeedback(
          "clienteFeedback",
          `Erro ao salvar cliente: ${err.message}`,
          "error"
        );
      }
    });
  }

  /* ================= PRODUTOS ================= */
  let produtosCache = [];

  function renderProdutos(produtos, filtro = "") {
    const tbody = document.getElementById("tabelaProdutosBody");
    if (!tbody) return;

    const termo = filtro.trim().toLowerCase();
    const lista = (produtos || []).filter(
      (p) =>
        !termo ||
        String(p.codigo || "").toLowerCase().includes(termo) ||
        String(p.nome || "").toLowerCase().includes(termo)
    );

    if (lista.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="5">Nenhum produto encontrado.</td></tr>';
      return;
    }

    tbody.innerHTML = lista
      .map((prod) => {
        const preco = prod.precoUnitario ?? prod.preco ?? 0;
        const qtd = prod.quantidadeEstoque ?? prod.quantidade ?? 0;
        const baixo = precisaReposicao(qtd);
        const badge = baixo
          ? '<span class="badge badge-low">Reposição (&lt; 5)</span>'
          : '<span class="badge badge-ok">Normal</span>';
        return `
        <tr>
          <td>${prod.codigo}</td>
          <td>${prod.nome}</td>
          <td>${ValidacoesConstruex.formatarMoeda(preco)}</td>
          <td><strong>${qtd}</strong></td>
          <td>${badge}</td>
        </tr>
      `;
      })
      .join("");
  }

  async function initProdutos(sessao) {
    aplicarRestricaoPerfil(sessao, "formProduto", "permissaoAviso");

    const busca = document.getElementById("buscaProduto");
    if (busca) {
      busca.addEventListener("input", () => {
        renderProdutos(produtosCache, busca.value);
      });
    }

    try {
      produtosCache = await apiFetch("/api/produtos");
      renderProdutos(produtosCache, busca ? busca.value : "");
    } catch (err) {
      mostrarFeedback(
        "produtoFeedback",
        `Erro ao carregar produtos: ${err.message}`,
        "error"
      );
    }

    const form = document.getElementById("formProduto");
    if (!form) return;

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      limparFeedback("produtoFeedback");

      if (!ValidacoesConstruex.podeGerenciarCadastros(sessao.perfil)) {
        mostrarFeedback(
          "produtoFeedback",
          "Apenas usuários com perfil Gerente podem cadastrar ou repor estoque.",
          "error"
        );
        return;
      }

      const codigoRaw = document.getElementById("codigoProduto").value;
      const nomeRaw = document.getElementById("nomeProduto").value;
      const precoRaw = document.getElementById("precoProduto").value;
      const qtdRaw = document.getElementById("qtdProduto").value;

      const valCodigo = ValidacoesConstruex.validarTextoObrigatorio(
        codigoRaw,
        "Código / SKU"
      );
      if (!valCodigo.valido) {
        mostrarFeedback("produtoFeedback", valCodigo.mensagem, "error");
        return;
      }

      const valNome = ValidacoesConstruex.validarTextoObrigatorio(
        nomeRaw,
        "Descrição do Produto"
      );
      if (!valNome.valido) {
        mostrarFeedback("produtoFeedback", valNome.mensagem, "error");
        return;
      }

      const valPreco = ValidacoesConstruex.validarNumeroPositivo(
        precoRaw,
        "Preço Unitário",
        true
      );
      if (!valPreco.valido) {
        mostrarFeedback("produtoFeedback", valPreco.mensagem, "error");
        return;
      }

      const valQtd = ValidacoesConstruex.validarNumeroPositivo(
        qtdRaw,
        "Quantidade a Adicionar",
        false
      );
      if (!valQtd.valido) {
        mostrarFeedback("produtoFeedback", valQtd.mensagem, "error");
        return;
      }

      const codigoPadrao = valCodigo.valor.toUpperCase();
      const existente = produtosCache.find(
        (p) => String(p.codigo || "").toUpperCase() === codigoPadrao
      );

      try {
        if (existente && existente.id != null) {
          const qtdAtual =
            existente.quantidadeEstoque ?? existente.quantidade ?? 0;
          const novaQtd = Number(qtdAtual) + Number(valQtd.valor);

          await apiFetch(`/api/produtos/${existente.id}`, {
            method: "PUT",
            body: JSON.stringify({
              codigo: codigoPadrao,
              nome: valNome.valor,
              categoria: existente.categoria || "Geral",
              unidade: existente.unidade || "UN",
              precoUnitario: valPreco.valor,
              quantidadeEstoque: novaQtd,
              estoqueMinimo: existente.estoqueMinimo ?? LIMITE_ESTOQUE_BAIXO,
              ativo: existente.ativo ?? true
            })
          });

          mostrarFeedback(
            "produtoFeedback",
            `Estoque atualizado! Novo saldo de ${codigoPadrao}: ${novaQtd} un.`,
            "success"
          );
        } else {
          await apiFetch("/api/produtos", {
            method: "POST",
            body: JSON.stringify({
              codigo: codigoPadrao,
              nome: valNome.valor,
              categoria: "Geral",
              unidade: "UN",
              precoUnitario: valPreco.valor,
              quantidadeEstoque: valQtd.valor,
              estoqueMinimo: LIMITE_ESTOQUE_BAIXO,
              ativo: true
            })
          });

          mostrarFeedback(
            "produtoFeedback",
            `Produto ${codigoPadrao} cadastrado com sucesso!`,
            "success"
          );
        }

        produtosCache = await apiFetch("/api/produtos");
        renderProdutos(produtosCache, busca ? busca.value : "");
        form.reset();
      } catch (err) {
        mostrarFeedback(
          "produtoFeedback",
          `Erro ao salvar produto: ${err.message}`,
          "error"
        );
      }
    });
  }

  /* ================= VENDAS ================= */
  let clientesVendaCache = [];
  let produtosVendaCache = [];

  function popularSelectsVenda(clientes, produtos) {
    const selCliente = document.getElementById("selectClienteVenda");
    const selProduto = document.getElementById("selectProdutoVenda");

    if (selCliente) {
      selCliente.innerHTML = (clientes || [])
        .map((c) => `<option value="${c.id}">${c.nome}</option>`)
        .join("");
    }

    if (selProduto) {
      selProduto.innerHTML = (produtos || [])
        .map((p) => {
          const preco = p.precoUnitario ?? p.preco ?? 0;
          const qtd = p.quantidadeEstoque ?? p.quantidade ?? 0;
          return `<option value="${p.id}">${p.codigo} — ${p.nome} (Disp.: ${qtd} | ${ValidacoesConstruex.formatarMoeda(preco)})</option>`;
        })
        .join("");
    }
  }

  function renderCarrinho() {
    const tbody = document.getElementById("tabelaItensPedidoBody");
    const totalEl = document.getElementById("valorTotalPedido");
    if (!tbody || !totalEl) return;

    if (carrinhoAtual.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="6">Nenhum item adicionado ao pedido.</td></tr>';
      totalEl.textContent = ValidacoesConstruex.formatarMoeda(0);
      return;
    }

    let totalGeral = 0;
    tbody.innerHTML = carrinhoAtual
      .map((item, idx) => {
        const subtotal = item.preco * item.quantidade;
        totalGeral += subtotal;
        return `
        <tr>
          <td>${item.codigo}</td>
          <td>${item.nome}</td>
          <td>${ValidacoesConstruex.formatarMoeda(item.preco)}</td>
          <td>${item.quantidade}</td>
          <td><strong>${ValidacoesConstruex.formatarMoeda(subtotal)}</strong></td>
          <td><button type="button" class="btn btn-danger" data-remove="${idx}">Remover</button></td>
        </tr>
      `;
      })
      .join("");

    totalEl.textContent = ValidacoesConstruex.formatarMoeda(totalGeral);

    tbody.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const index = Number(btn.getAttribute("data-remove"));
        carrinhoAtual.splice(index, 1);
        renderCarrinho();
      });
    });
  }

  function renderHistoricoVendas(vendas) {
    const tbody = document.getElementById("tabelaHistoricoVendasBody");
    if (!tbody) return;

    if (!vendas || vendas.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="5">Nenhuma venda registrada ainda.</td></tr>';
      return;
    }

    tbody.innerHTML = vendas
      .slice()
      .reverse()
      .map((v) => {
        const nomeCliente =
          typeof v.cliente === "object" && v.cliente !== null
            ? v.cliente.nome
            : v.cliente || "-";
        const pagamento = v.formaPagamento ?? v.pagamento ?? "-";
        const total = v.valorTotal ?? v.total ?? 0;
        const itensCount = Array.isArray(v.itens)
          ? v.itens.reduce((soma, it) => soma + Number(it.quantidade || 0), 0)
          : v.itensCount ?? 0;

        return `
        <tr>
          <td>#${v.id}</td>
          <td>${nomeCliente}</td>
          <td>${pagamento}</td>
          <td>${itensCount}</td>
          <td><strong>${ValidacoesConstruex.formatarMoeda(total)}</strong></td>
        </tr>
      `;
      })
      .join("");
  }

  async function carregarDadosVendas() {
    const [clientes, produtos, vendas] = await Promise.all([
      apiFetch("/api/clientes"),
      apiFetch("/api/produtos"),
      apiFetch("/api/vendas")
    ]);
    clientesVendaCache = clientes || [];
    produtosVendaCache = produtos || [];
    popularSelectsVenda(clientesVendaCache, produtosVendaCache);
    renderHistoricoVendas(vendas || []);
  }

  async function initVendas() {
    renderCarrinho();

    try {
      await carregarDadosVendas();
    } catch (err) {
      mostrarFeedback(
        "vendaFeedback",
        `Erro ao carregar dados da venda: ${err.message}`,
        "error"
      );
    }

    const formItem = document.getElementById("formAdicionarItem");
    const btnFinalizar = document.getElementById("btnFinalizarVenda");

    if (formItem) {
      formItem.addEventListener("submit", (event) => {
        event.preventDefault();
        limparFeedback("vendaFeedback");

        const produtoId = Number(
          document.getElementById("selectProdutoVenda").value
        );
        const qtdRaw = document.getElementById("qtdItemVenda").value;

        const valQtd = ValidacoesConstruex.validarNumeroPositivo(
          qtdRaw,
          "Quantidade",
          false
        );
        if (!valQtd.valido) {
          mostrarFeedback("vendaFeedback", valQtd.mensagem, "error");
          return;
        }

        const produto = produtosVendaCache.find(
          (p) => Number(p.id) === produtoId
        );
        if (!produto) {
          mostrarFeedback("vendaFeedback", "Produto não encontrado.", "error");
          return;
        }

        const estoqueDisp = Number(
          produto.quantidadeEstoque ?? produto.quantidade ?? 0
        );
        const precoUnit = Number(produto.precoUnitario ?? produto.preco ?? 0);

        const jaNoCarrinho = carrinhoAtual.find(
          (i) => Number(i.produtoId) === Number(produto.id)
        );
        const qtdJaNoCarrinho = jaNoCarrinho ? jaNoCarrinho.quantidade : 0;
        const qtdTotalDesejada = qtdJaNoCarrinho + valQtd.valor;

        if (qtdTotalDesejada > estoqueDisp) {
          mostrarFeedback(
            "vendaFeedback",
            `Estoque insuficiente para ${produto.nome}. Disponível: ${estoqueDisp} un.`,
            "error"
          );
          return;
        }

        if (jaNoCarrinho) {
          jaNoCarrinho.quantidade = qtdTotalDesejada;
        } else {
          carrinhoAtual.push({
            produtoId: produto.id,
            codigo: produto.codigo,
            nome: produto.nome,
            preco: precoUnit,
            quantidade: valQtd.valor
          });
        }

        renderCarrinho();
      });
    }

    if (btnFinalizar) {
      btnFinalizar.addEventListener("click", async () => {
        limparFeedback("vendaFeedback");

        if (carrinhoAtual.length === 0) {
          mostrarFeedback(
            "vendaFeedback",
            "Adicione ao menos um item antes de finalizar a venda.",
            "error"
          );
          return;
        }

        const clienteId = Number(
          document.getElementById("selectClienteVenda").value
        );
        const formaPagamento = document.getElementById("formaPagamento").value;

        if (!clienteId) {
          mostrarFeedback(
            "vendaFeedback",
            "Selecione um cliente para finalizar a venda.",
            "error"
          );
          return;
        }

        try {
          const payload = {
            cliente: { id: clienteId },
            formaPagamento,
            itens: carrinhoAtual.map((item) => ({
              produto: { id: item.produtoId },
              quantidade: item.quantidade
            }))
          };

          const vendaSalva = await apiFetch("/api/vendas", {
            method: "POST",
            body: JSON.stringify(payload)
          });

          const totalFinal =
            vendaSalva?.valorTotal ??
            carrinhoAtual.reduce(
              (acc, it) => acc + it.preco * it.quantidade,
              0
            );

          carrinhoAtual = [];
          renderCarrinho();
          await carregarDadosVendas();

          mostrarFeedback(
            "vendaFeedback",
            `Venda finalizada! Total: ${ValidacoesConstruex.formatarMoeda(totalFinal)}. Estoque atualizado.`,
            "success"
          );
        } catch (err) {
          mostrarFeedback(
            "vendaFeedback",
            `Erro ao finalizar venda: ${err.message}`,
            "error"
          );
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const sessao = carregarSessao();
    aplicarInfoSessao(sessao);

    const pagina = document.body.getAttribute("data-page");
    if (document.getElementById("formLogin")) initLogin(sessao);
    if (pagina === "dashboard") initDashboard();
    if (pagina === "clientes") initClientes(sessao);
    if (pagina === "produtos") initProdutos(sessao);
    if (pagina === "vendas") initVendas();
  });
})();