-- Adiciona colunas para estágio prático do aluno (Em Aula, Aulas Finalizadas, Aprovado no Exame)
-- e datas de finalização de aulas e aprovação no exame.
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS status_aluno VARCHAR(40),
  ADD COLUMN IF NOT EXISTS data_finalizacao_aulas DATE,
  ADD COLUMN IF NOT EXISTS data_aprovacao_exame DATE;
