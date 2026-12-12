package br.com.construex.web.service;

import br.com.construex.web.model.Cliente;
import br.com.construex.web.repository.ClienteRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ClienteService {

    private final ClienteRepository clienteRepository;

    public ClienteService(ClienteRepository clienteRepository) {
        this.clienteRepository = clienteRepository;
    }

    public List<Cliente> listarTodos() {
        return clienteRepository.findAll();
    }

    public Cliente buscarPorId(Long id) {
        return clienteRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Cliente nao encontrado com ID: " + id));
    }

    @Transactional
    public Cliente salvar(Cliente cliente) {
        if (cliente.getAtivo() == null) {
            cliente.setAtivo(true);
        }
        return clienteRepository.save(cliente);
    }

    @Transactional
    public Cliente atualizar(Long id, Cliente dados) {
        Cliente existente = buscarPorId(id);
        existente.setNome(dados.getNome());
        existente.setCpfCnpj(dados.getCpfCnpj());
        existente.setTelefone(dados.getTelefone());
        existente.setEmail(dados.getEmail());
        existente.setEndereco(dados.getEndereco());
        if (dados.getAtivo() != null) {
            existente.setAtivo(dados.getAtivo());
        }
        return clienteRepository.save(existente);
    }

    @Transactional
    public void excluir(Long id) {
        Cliente existente = buscarPorId(id);
        clienteRepository.delete(existente);
    }
}