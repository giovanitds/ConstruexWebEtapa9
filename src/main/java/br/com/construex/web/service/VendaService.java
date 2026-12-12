package br.com.construex.web.service;

import br.com.construex.web.model.Cliente;
import br.com.construex.web.model.ItemVenda;
import br.com.construex.web.model.Produto;
import br.com.construex.web.model.Venda;
import br.com.construex.web.repository.VendaRepository;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class VendaService {

    private final VendaRepository vendaRepository;
    private final ClienteService clienteService;
    private final ProdutoService produtoService;

    public VendaService(
            VendaRepository vendaRepository,
            ClienteService clienteService,
            ProdutoService produtoService) {
        this.vendaRepository = vendaRepository;
        this.clienteService = clienteService;
        this.produtoService = produtoService;
    }

    public List<Venda> listarTodas() {
        return vendaRepository.findAll();
    }

    public Venda buscarPorId(Long id) {
        return vendaRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Venda nao encontrada com ID: " + id));
    }

    @Transactional
    public Venda registrarVenda(Venda venda) {
        if (venda.getCliente() == null || venda.getCliente().getId() == null) {
            throw new IllegalArgumentException("Cliente da venda e obrigatorio.");
        }
        if (venda.getItens() == null || venda.getItens().isEmpty()) {
            throw new IllegalArgumentException("A venda deve conter ao menos um item.");
        }

        Cliente cliente = clienteService.buscarPorId(venda.getCliente().getId());
        venda.setCliente(cliente);

        if (venda.getDataVenda() == null) {
            venda.setDataVenda(LocalDateTime.now());
        }

        BigDecimal totalVenda = BigDecimal.ZERO;

        for (ItemVenda item : venda.getItens()) {
            if (item.getProduto() == null || item.getProduto().getId() == null) {
                throw new IllegalArgumentException("Produto do item de venda e obrigatorio.");
            }
            int quantidade = item.getQuantidade() != null ? item.getQuantidade() : 0;
            if (quantidade <= 0) {
                throw new IllegalArgumentException("Quantidade do item deve ser maior que zero.");
            }

            Produto produto = produtoService.buscarPorId(item.getProduto().getId());
            produtoService.baixarEstoque(produto.getId(), quantidade);

            BigDecimal precoUnitario = item.getPrecoUnitario() != null
                    ? item.getPrecoUnitario()
                    : produto.getPrecoUnitario();
            BigDecimal subtotal = precoUnitario.multiply(BigDecimal.valueOf(quantidade));

            item.setProduto(produto);
            item.setPrecoUnitario(precoUnitario);
            item.setSubtotal(subtotal);
            item.setVenda(venda);

            totalVenda = totalVenda.add(subtotal);
        }

        venda.setValorTotal(totalVenda);
        return vendaRepository.save(venda);
    }

    @Transactional
    public void excluir(Long id) {
        Venda existente = buscarPorId(id);
        vendaRepository.delete(existente);
    }
}