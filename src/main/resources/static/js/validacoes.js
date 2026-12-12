const ValidacoesConstruex = (() => {
  function apenasDigitos(valor) {
    return String(valor || "").replace(/\D/g, "");
  }

  function formatarMoeda(valor) {
    const numero = Number(valor) || 0;
    return numero.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    });
  }

  function formatarDocumento(doc) {
    const digitos = apenasDigitos(doc);
    if (digitos.length === 11) {
      return digitos.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    }
    if (digitos.length === 14) {
      return digitos.replace(
        /(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/,
        "$1.$2.$3/$4-$5"
      );
    }
    return doc;
  }

  function validarTextoObrigatorio(valor, nomeCampo) {
    const limpo = String(valor || "").trim();
    if (!limpo) {
      return { valido: false, mensagem: `O campo "${nomeCampo}" é obrigatório.` };
    }
    return { valido: true, valor: limpo };
  }

  function validarNomeSemNumeros(nome) {
    const limpo = String(nome || "").trim();
    if (!limpo) {
      return { valido: false, mensagem: "Informe o nome do cliente." };
    }
    if (/\d/.test(limpo)) {
      return {
        valido: false,
        mensagem: "O nome não pode conter números."
      };
    }
    return { valido: true, valor: limpo };
  }

  function validarCpfCnpj(documento) {
    const digitos = apenasDigitos(documento);
    if (digitos.length !== 11 && digitos.length !== 14) {
      return {
        valido: false,
        mensagem: "CPF deve ter 11 dígitos ou CNPJ deve ter 14 dígitos."
      };
    }
    if (/^(\d)\1+$/.test(digitos)) {
      return {
        valido: false,
        mensagem: "Documento inválido: sequência repetida não permitida."
      };
    }
    return { valido: true, valor: digitos };
  }

  function validarNumeroPositivo(valor, nomeCampo, permitirDecimal = false) {
    const numero = permitirDecimal ? parseFloat(valor) : parseInt(valor, 10);
    if (Number.isNaN(numero) || numero <= 0) {
      return {
        valido: false,
        mensagem: `Informe um valor maior que zero para "${nomeCampo}".`
      };
    }
    return { valido: true, valor: numero };
  }

  function podeGerenciarCadastros(perfil) {
    return perfil === "Gerente";
  }

  return {
    apenasDigitos,
    formatarMoeda,
    formatarDocumento,
    validarTextoObrigatorio,
    validarNomeSemNumeros,
    validarCpfCnpj,
    validarNumeroPositivo,
    podeGerenciarCadastros
  };
})();