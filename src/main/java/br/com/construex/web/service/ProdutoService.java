package br.com.construex.web.service;

import br.com.construex.web.model.Produto;
import br.com.construex.web.repository.ProdutoRepository;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProdutoService {

    private final ProdutoRepository produtoRepository;

    public ProdutoService(ProdutoRepository produtoRepository) {
        this.produtoRepository = produtoRepository;
    }

    public List<Produto> listarTodos() {
        return produtoRepository.findAll();
    }

    public Produto buscarPorId(Long id) {
        return produtoRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Produto nao encontrado com ID: " + id));
    }

    @Transactional
    public Produto salvar(Produto produto) {
        if (produto.getUnidade() == null || produto.getUnidade().isBlank()) {
            produto.setUnidade("UN");
        }
        if (produto.getPrecoUnitario() == null) {
            produto.setPrecoUnitario(BigDecimal.ZERO);
        }
        if (produto.getQuantidadeEstoque() == null) {
            produto.setQuantidadeEstoque(0);
        }
        if (produto.getEstoqueMinimo() == null) {
            produto.setEstoqueMinimo(5);
        }
        if (produto.getAtivo() == null) {
            produto.setAtivo(true);
        }
        return produtoRepository.save(produto);
    }

    @Transactional
    public Produto atualizar(Long id, Produto dados) {
        Produto existente = buscarPorId(id);
        existente.setCodigo(dados.getCodigo());
        existente.setNome(dados.getNome());
        existente.setCategoria(dados.getCategoria());
        if (dados.getUnidade() != null && !dados.getUnidade().isBlank()) {
            existente.setUnidade(dados.getUnidade());
        }
        if (dados.getPrecoUnitario() != null) {
            existente.setPrecoUnitario(dados.getPrecoUnitario());
        }
        if (dados.getQuantidadeEstoque() != null) {
            existente.setQuantidadeEstoque(dados.getQuantidadeEstoque());
        }
        if (dados.getEstoqueMinimo() != null) {
            existente.setEstoqueMinimo(dados.getEstoqueMinimo());
        }
        if (dados.getAtivo() != null) {
            existente.setAtivo(dados.getAtivo());
        }
        return produtoRepository.save(existente);
    }

    @Transactional
    public void baixarEstoque(Long produtoId, int quantidade) {
        Produto produto = buscarPorId(produtoId);
        int estoqueAtual = produto.getQuantidadeEstoque() != null ? produto.getQuantidadeEstoque() : 0;
        if (quantidade <= 0) {
            throw new IllegalArgumentException("Quantidade deve ser maior que zero.");
        }
        if (estoqueAtual < quantidade) {
            throw new IllegalArgumentException("Estoque insuficiente para o produto: " + produto.getNome());
        }
        produto.setQuantidadeEstoque(estoqueAtual - quantidade);
        produtoRepository.save(produto);
    }

    @Transactional
    public void excluir(Long id) {
        Produto existente = buscarPorId(id);
        produtoRepository.delete(existente);
    }
}